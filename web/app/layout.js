import { Anek_Latin } from "next/font/google";
import "./globals.css";

// Anek Latin (Ek Type, Mumbai). The width axis is loaded so headings can
// run condensed while body text stays at normal width.
const anek = Anek_Latin({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-anek",
  display: "swap",
});

export const metadata = {
  title: "SmallCRM — The simple CRM for teams of 3 to 25",
  description: "The simple CRM for teams of 3 to 25. Contacts, deals, follow-ups, invoices and customer feedback — 3 se 25 logo ki team ke liye simple CRM.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={anek.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
