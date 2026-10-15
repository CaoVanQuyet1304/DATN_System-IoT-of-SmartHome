module.exports = (schema, source = "body") => (req, res, next) => {
  console.log(`[Validate] Validating ${source}:`, JSON.stringify(req[source], null, 2));

  const { error, value } = schema.validate(req[source], {
    abortEarly: false,
    convert: true,
    stripUnknown: true,
    allowUnknown: true
  });

  if (error) {
    console.log('[Validate] Validation errors:', error.details);
    return next({
      statusCode: 400,
      message: "Dữ liệu gửi lên không hợp lệ",
      errors: error.details.map((item) => ({
        field: item.path.join("."),
        message: item.message,
        type: item.type
      }))
    });
  }

  console.log('[Validate] Validation passed. Cleaned value:', value);
  req[source] = value;
  return next();
};
