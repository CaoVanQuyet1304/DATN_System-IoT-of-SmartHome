import net from "net";
import { Aedes } from "aedes";

const PORT = Number(process.env.LOCAL_BROKER_PORT || 1883);
const broker = await Aedes.createBroker();
const server = net.createServer(broker.handle);

broker.on("client", (c) => console.log("[LocalBroker] client:", c.id));
broker.on("subscribe", (subs, c) =>
  console.log("[LocalBroker] subscribe:", c?.id, subs.map((s) => s.topic).join(","))
);
broker.on("clientDisconnect", (c) => console.log("[LocalBroker] disconnect:", c?.id));
broker.on("clientError", (c, e) => console.log("[LocalBroker] clientError:", c?.id, e.message));

let pubCount = 0;
broker.on("publish", () => {
  pubCount += 1;
});
setInterval(() => {
  console.log(`[LocalBroker] publish trong 5s qua: ${pubCount}`);
  pubCount = 0;
}, 5000);

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `[LocalBroker] Cổng ${PORT} đang bị chiếm. Hãy tắt broker cũ hoặc chạy lại với LOCAL_BROKER_PORT khác.`
    );
  } else {
    console.error("[LocalBroker] Lỗi server:", error.message);
  }
  process.exit(1);
});

server.listen(PORT, () => console.log(`[LocalBroker] listening on ${PORT}`));
