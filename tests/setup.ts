import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

export default async function setup() {
  const db = await PGlite.create();
  const postgres = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 3183, maxConnections: 20 });
  await postgres.start();

  // Local substitute for the managed get-session endpoint. Only test cookies resolve.
  let registered = false;
  let verified = false;
  const account = () => ({
    id: "signup", name: "New member", email: "signup@example.test", emailVerified: verified,
  });
  const auth = createServer(async (req, res) => {
    const match = req.headers.cookie?.match(/__Secure-neon-auth\.session_token=(owner|reader|pending|signup)(?:;|$)/);
    const id = match?.[1];
    res.setHeader("Content-Type", "application/json");
    const send = (status: number, data: unknown) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    if (req.method === "POST") {
      const bytes = [];
      for await (const chunk of req) bytes.push(chunk);
      const body = JSON.parse(Buffer.concat(bytes).toString() || "{}");
      switch (req.url) {
        case "/auth/sign-up/email":
          registered = body.email === account().email;
          return send(200, { token: null, user: account() });
        case "/auth/email-otp/send-verification-otp":
          return send(200, { success: true });
        case "/auth/email-otp/verify-email":
          verified = registered && body.email === account().email && body.otp === "012345";
          return send(verified ? 200 : 400, verified ? { status: true, user: account() } : { message: "Invalid code" });
        case "/auth/sign-in/email":
          if (!verified || body.email !== account().email || body.password !== "ExamplePass123!")
            return send(401, { message: "Invalid credentials" });
          res.setHeader("Set-Cookie", "__Secure-neon-auth.session_token=signup; Path=/; HttpOnly; Secure; SameSite=Lax");
          return send(200, { token: "signup", user: account() });
        case "/auth/sign-out":
          res.setHeader("Set-Cookie", "__Secure-neon-auth.session_token=; Path=/; HttpOnly; Secure; Max-Age=0");
          return send(200, { success: true });
      }
    }
    if (req.url?.startsWith("/auth/get-session")) {
      res.end(JSON.stringify(id ? {
        user: { id, name: id, email: `${id}@example.test`, emailVerified: id !== "pending" },
        session: { id: `session-${id}`, userId: id, expiresAt: new Date(Date.now() + 3600000).toISOString() },
      } : null));
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve, reject) => auth.once("error", reject).listen(3178, "127.0.0.1", resolve));
  return async () => {
    auth.closeAllConnections();
    auth.close();
    await postgres.stop();
    await db.close();
  };
}
