import { createStartHandler } from "@tanstack/start-server-core";
import { defaultStreamHandler } from "@tanstack/react-start-server";

export default createStartHandler(defaultStreamHandler);
