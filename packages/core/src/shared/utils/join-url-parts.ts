// Determine if a slash has to be added between the parts you're combining.
// And combine the parts.
// Pass an empty string as the last argument if you want the returned URL
// to end with a slash.
function joinUrlParts(...parts: any[]) {
  let result = '';
  parts.forEach((part: any, index: number) => {
    if (index !== 0) {
      const resultEndsWithSlash = /\/$/.test(result);
      const partStartsWithSlash = /^\//.test(part);
      if (resultEndsWithSlash && partStartsWithSlash) {
        result = result.replace(/\/$/, '');
      } else if (!resultEndsWithSlash && !partStartsWithSlash) {
        result += '/';
      }
    }
    result += part;
  });
  return result;
}

export default joinUrlParts;
