import Header from "./components/Header";
import StatusPanel from "./components/StatusPanel";
import Feed from "./components/Feed";
import { mockStatus } from "./data/mockStatus";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <Header />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <StatusPanel status={mockStatus} />
        <Feed />
      </main>
    </div>
  );
}