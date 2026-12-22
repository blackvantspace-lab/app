import { permanentRedirect } from "next/navigation";

export default function PlatformPage() {
  permanentRedirect("/about");
}
