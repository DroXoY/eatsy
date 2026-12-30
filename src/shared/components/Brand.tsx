import { Link } from "react-router-dom";

export function Brand({
  to = "/canteen",
  tone = "light",
}: {
  to?: string;
  tone?: "light" | "dark";
}) {
  return (
    <Link
      aria-label="EatSy Beranda"
      className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso"
      to={to}
    >
      <img
        alt="Logo EatSy"
        className="h-10 w-10 rounded-[13px] object-cover shadow-sm"
        src="/assets/eatsy-logo.jpeg"
      />
      <span
        className={`text-[22px] font-extrabold tracking-[-0.05em] ${
          tone === "dark" ? "text-white" : "text-espresso"
        }`}
      >
        Eat<span className={tone === "dark" ? "text-honey" : "text-chili"}>Sy</span>
      </span>
    </Link>
  );
}
