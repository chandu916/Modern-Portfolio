import type { Metadata } from "next";
import AvatarViewer from "./AvatarViewer";
import "./avatar.css";

export const metadata: Metadata = {
  title: "Chandhan Madapakula — 360° character preview",
  description: "Explore Chandhan’s 3D character from every angle.",
  robots: { index: false, follow: false },
};

export default function AvatarPage() {
  return <AvatarViewer />;
}
