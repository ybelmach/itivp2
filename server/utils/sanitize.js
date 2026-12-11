function stripTags(value) {
  return value.replace(/<[^>]*>/g, '').trim();
}

module.exports = { stripTags };
