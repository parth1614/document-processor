import App from "./app";
import UploadRoute from "./routes/upload.routes";
import logger from "./utils/logger";

const PORT = process.env.PORT || 3009;

const envv = process.env.NODE_ENV || "development";

const app = new App([new UploadRoute()]);

app.app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`=================================`);
  logger.info(`======= ENV: ${envv} =======`);
  logger.info(`🚀 App listening on the port ${PORT}`);
  logger.info(`🚦 WebSocket is listening on the port 8080`);
  logger.info(`=================================`);
});
