type LogContext = Record<string, unknown>;

function formatMessage(level: string, message: string, context?: LogContext) {
  const timestamp = new Date().toISOString();
  if (context && Object.keys(context).length > 0) {
    return `[${timestamp}] [${level.toUpperCase()}] ${message} ${JSON.stringify(
      context
    )}`;
  }
  return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
}

const logger = {
  info(contextOrMsg: LogContext | string, msg?: string) {
    if (typeof contextOrMsg === "string") {
      console.log(formatMessage("info", contextOrMsg));
    } else {
      console.log(formatMessage("info", msg || "", contextOrMsg));
    }
  },
  warn(contextOrMsg: LogContext | string, msg?: string) {
    if (typeof contextOrMsg === "string") {
      console.warn(formatMessage("warn", contextOrMsg));
    } else {
      console.warn(formatMessage("warn", msg || "", contextOrMsg));
    }
  },
  error(contextOrMsg: LogContext | string, msg?: string) {
    if (typeof contextOrMsg === "string") {
      console.error(formatMessage("error", contextOrMsg));
    } else {
      console.error(formatMessage("error", msg || "", contextOrMsg));
    }
  },
};

export default logger;
