import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });

export const metadata = {
  title: "SmallCRM — The simple CRM for teams of 3 to 25",
  description: "The simple CRM for teams of 3 to 25. Contacts, deals, follow-ups, invoices and customer feedback — 3 se 25 logo ki team ke liye simple CRM.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
