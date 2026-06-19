import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    vapiPublicKey: process.env.VAPI_PUBLIC_KEY || "",
    vapiAssistantId: process.env.VAPI_ASSISTANT_ID || ""
  });
}
