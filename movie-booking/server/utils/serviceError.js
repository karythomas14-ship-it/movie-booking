class ServiceError extends Error {
  constructor(status, message, errors = []) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.errors = errors;
  }
}

module.exports = { ServiceError };
