"use client";
export default function ErrorPage() {
  return <main className="done"><h1>The shop didn&apos;t load</h1><p>Something went wrong on our side. Try again in a minute, or message @oatieslk on Instagram.</p><p style={{ marginTop: 24 }}><button className="btn dark" onClick={() => location.reload()}><span>Try again</span></button></p></main>;
}
