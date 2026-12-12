import { promisify } from 'node:util';
import {
  unlink as _unlink,
  readdirSync,
  statSync,
  createWriteStream,
  copyFileSync
} from 'node:fs';
import path from 'node:path';
import { getLogger } from '@sitespeed.io/log';
import { execa } from 'execa';
import { removeDirAndFiles } from '../../../support/fileUtil.js';
import {
  Android,
  getFirefoxAppDir,
  isAndroidConfigured
} from '../../../android/index.js';
const log = getLogger('browsertime.video');

const unlink = promisify(_unlink);

async function enableWindowRecorder(enable, browser) {
  enable = enable ? 'true' : 'false';

  // We wrap windowUtils.setCompositionRecording(...) in Promise.resolve() to
  // work on both the older (synchronous) and newer (asynchronous)
  // setCompositionRecorder API.
  // Without the catch a failure is only a script timeout after minutes.
  const script = `\
      const cb = arguments[arguments.length-1];
      Promise.resolve(
        windowUtils.setCompositionRecording(${enable})
      )
        .then(() => cb(), error => cb({ error: String(error) }));
  `;

  const result = await browser.runPrivilegedAsyncScript(
    script,
    'toggle composition recorder'
  );
  if (result?.error) {
    throw new Error(`Firefox window recorder failed: ${result.error}`);
  }
}

function findRecordingDirectory(baseDir) {
  let closest_mtime = 0;
  let directory;

  for (const file of readdirSync(baseDir)) {
    if (file.startsWith('windowrecording-')) {
      let fullPath = path.join(baseDir, file);
      let mtime = statSync(fullPath).mtime;
      if (mtime > closest_mtime) {
        closest_mtime = mtime;
        directory = fullPath;
      }
    }
  }

  log.debug('Using window recording directory: ' + directory);
  if (directory === undefined) {
    log.error('Could not find window recording directory in ' + baseDir);
  }
  return directory;
}

function findRecordingStartTime(recordingDir) {
  // Recording directory has the following format:
  // .../browsertime-results/<web address>/<date time>/windowrecording-<unix recording start time>
  return recordingDir.slice(recordingDir.lastIndexOf('-') + 1);
}

function findTimeToFirstFrame(recordingDir) {
  const files = readdirSync(recordingDir);
  if (files === undefined || files.length === 0) {
    log.error('Could not find recordings in ' + recordingDir);
  } else {
    // Iterate through files, extract the time from the filenames, and return the smallest time
    // eslint-disable-next-line unicorn/no-array-reduce
    return files.reduce((accumulator, fileName) => {
      const time = Number.parseInt(fileName.split('-')[2].split('.')[0], 10);
      return Math.min(accumulator, time);
    }, Number.POSITIVE_INFINITY);
  }
}

// ffmpeg's concat demuxer reads a quoted path up to the next quote and has no
// escape inside quotes, so an apostrophe closes the quote and is written as '\''.
function concatQuote(filePath) {
  return "'" + filePath.replaceAll("'", String.raw`'\''`) + "'";
}

function writeFrameDurationsToFile(directoryName, imageFiles, exactTimes) {
  // ffmpeg reads each PNG with a 25 fps time base, which moves the frames to
  // a 40 ms grid. A 1000 fps time base keeps the millisecond times.
  // ffmpeg before 5.0 does not know the option keyword.
  const fileOption = exactTimes ? 'option framerate 1000\n' : '';
  return new Promise((resolve, reject) => {
    const stream = createWriteStream(path.join(directoryName, 'durations.txt'));
    // Listen before 'open': a file that cannot be opened emits 'error' first.
    stream.on('error', () => {
      reject(new Error('Error writing durations to file.'));
    });
    stream.once('open', function () {
      stream.write(
        'file ' +
          concatQuote(path.join(directoryName, imageFiles[0].filename)) +
          '\n' +
          fileOption
      );
      for (let index = 1; index < imageFiles.length; index++) {
        let duration =
          (imageFiles[index].offset - imageFiles[index - 1].offset) / 1000;
        stream.write('duration ' + duration.toString() + '\n');
        stream.write(
          'file ' +
            concatQuote(path.join(directoryName, imageFiles[index].filename)) +
            '\n' +
            fileOption
        );
      }
      stream.end();
      stream.on('finish', () => {
        resolve(true);
      });
    });
  });
}

async function generateVideo(destination, recordingDirectoryName) {
  let imageFiles = [];

  for (const file of readdirSync(recordingDirectoryName)) {
    // Format of the filenames are "frame-<num>-<offset>.png"
    // where num is frame number and offset is time since capture start in ms.
    let fields = file.split('-');
    let frameno = ('0000' + fields[1]).slice(-4);
    let newFilename = 'frame' + frameno + '.png';
    let offset = fields[2].split('.')[0];
    copyFileSync(
      path.join(recordingDirectoryName, file),
      path.join(recordingDirectoryName, newFilename)
    );
    imageFiles.push({ filename: newFilename, offset: offset });
  }

  imageFiles.sort(function (a, b) {
    if (a.filename < b.filename) return -1;
    if (a.filename > b.filename) return 1;
    return 0;
  });
  await writeFrameDurationsToFile(recordingDirectoryName, imageFiles, true);

  const vfr_arguments = [
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    path.join(recordingDirectoryName, 'durations.txt'),
    '-vf',
    'pad=ceil(iw/2)*2:ceil(ih/2)*2',
    '-fps_mode',
    'vfr',
    '-pix_fmt',
    'yuv420p',
    destination
  ];
  log.debug('Executing command: ffmpeg ' + vfr_arguments.join(' '));
  try {
    await execa('ffmpeg', vfr_arguments);
  } catch (error) {
    // ffmpeg 9 removed -vsync, ffmpeg before 5.1 only has -vsync.
    if (!String(error.stderr).includes("Unrecognized option 'fps_mode'")) {
      throw error;
    }
    vfr_arguments[vfr_arguments.indexOf('-fps_mode')] = '-vsync';
    await writeFrameDurationsToFile(recordingDirectoryName, imageFiles, false);
    log.debug('Executing command: ffmpeg ' + vfr_arguments.join(' '));
    await execa('ffmpeg', vfr_arguments);
  }
  return removeDirAndFiles(recordingDirectoryName);
}

export class FirefoxWindowRecorder {
  constructor(options, browser, baseDir) {
    this.options = options;
    this.browser = browser;
    this.baseDir = baseDir;
    this.recordingStartTime = undefined;
    this.timeToFirstFrame = undefined;
  }

  async start() {
    log.info('Start firefox window recorder.');

    if (isAndroidConfigured(this.options)) {
      this.android = new Android(this.options);
      // Remove recordings that a failed earlier test left on the phone.
      await this.android._runCommandAndGet(
        `rm -rf ${getFirefoxAppDir(this.options.firefox)}/windowrecording-*`
      );
    }

    return enableWindowRecorder(true, this.browser);
  }

  async stop(destination) {
    log.info('Stop firefox window recorder.');
    await enableWindowRecorder(false, this.browser);

    if (isAndroidConfigured(this.options)) {
      await this.android.pullWindowRecordings(
        getFirefoxAppDir(this.options.firefox),
        this.baseDir
      );
    }

    // FIXME update to rename/move file
    // The destination file could exixt of we use --resultDir
    // so make sure we remove it first
    if (this.options.resultDir) {
      try {
        await unlink(destination);
      } catch {
        // Nothing to see here
      }
    }

    let recordingDir = findRecordingDirectory(this.baseDir);
    this.recordingStartTime = findRecordingStartTime(recordingDir);
    this.timeToFirstFrame = findTimeToFirstFrame(recordingDir);
    await generateVideo(
      destination,
      recordingDir,
      this.recordingStartTime,
      this.timeToFirstFrame
    );
    log.debug(`Writing to ${destination}`);
  }
}
