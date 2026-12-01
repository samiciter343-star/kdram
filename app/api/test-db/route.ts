import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const series = await prisma.series.findMany();

    return NextResponse.json({
      success: true,
      count: series.length,
      data: series,
    });
  } catch (error) {
    console.error("Database error:", error);

    return NextResponse.json(
      { success: false, error: "Database connection failed" },
      { status: 500 },
    );
  }
}