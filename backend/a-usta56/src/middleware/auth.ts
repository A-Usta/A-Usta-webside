import type { FastifyReply, FastifyRequest } from "fastify";
import { supabase } from "../config/supabase.js";

export type AuthenticatedRequest = FastifyRequest & {
  user: {
    id: string;
    email?: string;
  };
};

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const authorization = request.headers.authorization;

  if (typeof authorization !== "string" || !authorization.startsWith("Bearer ")) {
    return reply.code(401).send({
      error: "Unauthorized",
      message: "Authentication token is required",
    });
  }

  const token = authorization.slice("Bearer ".length).trim();

  if (!token) {
    return reply.code(401).send({
      error: "Unauthorized",
      message: "Authentication token is required",
    });
  }

  // Do not forward oversized, concatenated or malformed header credentials.
  // Supabase remains the only authority for token validity and user identity.
  const authorizationCount = request.raw.rawHeaders.reduce((count, header, index) =>
    index % 2 === 0 && header.toLowerCase() === "authorization" ? count + 1 : count, 0);
  if (authorizationCount > 1 || token.length > 8192 || /[^A-Za-z0-9._~+/=-]/.test(token)) {
    return reply.code(401).send({
      error: "Unauthorized",
      message: "Invalid or expired authentication token",
    });
  }

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return reply.code(401).send({
      error: "Unauthorized",
      message: "Invalid or expired authentication token",
    });
  }

  (request as AuthenticatedRequest).user = {
    id: data.user.id,
    email: data.user.email,
  };
}
