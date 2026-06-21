import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY || '';

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Supabase URL or Key is missing in environment variables.");
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ status: "error", message: "Unauthorized: Missing token" }, { status: 401 });
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseKey,
      {
        global: {
          headers: {
            Authorization: authHeader,
          },
        },
      }
    );

    // Dapatkan sesi user untuk keamanan
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ status: "error", message: "Unauthorized: Invalid token" }, { status: 401 });
    }

    const body = await req.json();

    const { error } = await supabase.from("locations").insert({
      name: body.name,
      latitude: body.latitude,
      longitude: body.longitude,
      radius: body.radius,
      type: body.type,
      map_url: body.mapUrl || "",
    });

    if (error) {
      console.error("Supabase insert error:", error);
      return NextResponse.json({ status: "error", message: error.message }, { status: 500 });
    }

    return NextResponse.json({ status: "success", message: "Location added" }, { status: 201 });
  } catch (error: any) {
    console.error("API error:", error);
    return NextResponse.json({ status: "error", message: error.message || "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY || '';

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Supabase URL or Key is missing in environment variables.");
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ status: "error", message: "Unauthorized: Missing token" }, { status: 401 });
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseKey,
      {
        global: {
          headers: {
            Authorization: authHeader,
          },
        },
      }
    );

    // Dapatkan sesi user untuk keamanan
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ status: "error", message: "Unauthorized: Invalid token" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ status: "error", message: "Missing location ID" }, { status: 400 });
    }

    const body = await req.json();

    const updates: any = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.latitude !== undefined) updates.latitude = body.latitude;
    if (body.longitude !== undefined) updates.longitude = body.longitude;
    if (body.radius !== undefined) updates.radius = body.radius;
    if (body.type !== undefined) updates.type = body.type;
    if (body.mapUrl !== undefined) updates.map_url = body.mapUrl;

    const { error } = await supabase.from("locations").update(updates).eq("id", id);

    if (error) {
      console.error("Supabase update error:", error);
      return NextResponse.json({ status: "error", message: error.message }, { status: 500 });
    }

    return NextResponse.json({ status: "success", message: "Location updated" }, { status: 200 });
  } catch (error: any) {
    console.error("API error:", error);
    return NextResponse.json({ status: "error", message: error.message || "Internal server error" }, { status: 500 });
  }
}
