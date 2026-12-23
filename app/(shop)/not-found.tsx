import { Go } from "@/components/Shop";
export default function NotFound() {
  return <div className="done"><h1>That page has been eaten</h1><p>There&apos;s nothing at this address.</p><p style={{ marginTop: 24 }}><Go className="btn dark" href="/menu"><span>See the menu</span></Go></p></div>;
}
