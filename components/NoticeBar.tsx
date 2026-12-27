"use client";

import { useEffect, useState } from "react";
import { fetchPublicSettings } from "@/lib/events";

// Message d'information général (maintenance, incident…) défini par l'administration ; affiché en haut de l'application.
export default function NoticeBar() {
  const [msg, setMsg] = useState("");
  useEffect(() => { fetchPublicSettings().then((s) => setMsg((s.notice_message ?? "").trim())); }, []);
  if (!msg) return null;
  return <div className="noticebar" role="status">{msg}</div>;
}
