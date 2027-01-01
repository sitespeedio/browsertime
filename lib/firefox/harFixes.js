function getHeader(headers, name) {
  const header = (headers || []).find(h => h.name.toLowerCase() === name);
  return header ? header.value : undefined;
}

/**
 * Add the redirect URL and the content size that the Firefox HAR does not
 * have. Tools that read the HAR (for example pagexray and the coach) use
 * them to find redirects, uncompressed text and the image size.
 * @param {object} har - The HAR from the BiDi HAR recorder.
 * @returns {object} The same HAR.
 */
export function addMissingFirefoxHarFields(har) {
  for (const entry of har.log.entries) {
    const response = entry.response;
    const location = getHeader(response.headers, 'location');
    if (
      response.status >= 300 &&
      response.status < 400 &&
      !response.redirectURL &&
      location
    ) {
      try {
        response.redirectURL = new URL(location, entry.request.url).href;
      } catch {
        // Keep the empty redirect URL if the location is not a valid URL
      }
    }

    // bodySize is all the bytes received, with the headers. Without
    // content encoding, the content is the body.
    if (
      response.content.size === 0 &&
      !getHeader(response.headers, 'content-encoding') &&
      response.bodySize > 0 &&
      response.headersSize >= 0
    ) {
      response.content.size = Math.max(
        0,
        response.bodySize - response.headersSize
      );
    }
  }
  return har;
}
