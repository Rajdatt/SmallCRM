import "./globals.css";

export const metadata = {
  title: "SmallCRM — The simple CRM for teams of 3 to 25",
  description: "The simple CRM for teams of 3 to 25. Contacts, deals, follow-ups, invoices and customer feedback — 3 se 25 logo ki team ke liye simple CRM.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
