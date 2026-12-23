import {
  Globe,
  IndianRupee,
  Instagram,
  Link2,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  Star,
  UtensilsCrossed,
  Youtube,
} from "lucide-react";
import type { HubLinkType } from "@/lib/smart-hubs";

export function HubLinkGlyph({
  type,
  className = "h-5 w-5",
}: {
  type: HubLinkType;
  className?: string;
}) {
  switch (type) {
    case "google_review":
      return <Star className={className} fill="currentColor" strokeWidth={1.75} />;
    case "instagram":
      return <Instagram className={className} strokeWidth={2} />;
    case "whatsapp":
      return <MessageCircle className={className} strokeWidth={2} />;
    case "upi":
      return <IndianRupee className={className} strokeWidth={2.2} />;
    case "menu":
      return <UtensilsCrossed className={className} strokeWidth={2} />;
    case "maps":
      return <MapPin className={className} strokeWidth={2} />;
    case "phone":
      return <Phone className={className} strokeWidth={2} />;
    case "email":
      return <Mail className={className} strokeWidth={2} />;
    case "youtube":
      return <Youtube className={className} strokeWidth={2} />;
    case "facebook":
      return <Share2 className={className} strokeWidth={2} />;
    case "linkedin":
      return <Linkedin className={className} strokeWidth={2} />;
    case "website":
      return <Globe className={className} strokeWidth={2} />;
    default:
      return <Link2 className={className} strokeWidth={2} />;
  }
}
