import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps, unwrap } from "../../lib/dashboard";
import { useState, useEffect } from "react";
import * as api from "../../api";
import { Report } from "./report";
import { Quiz } from "./quiz";
export function PracticeSession(
  props: PageProps & { id: number; questionId: number; close: () => void },
) {
  const [session, setSession] = useState<
    api.ActivePractice | api.PracticeReport | null
  >(null);
  async function load() {
    setSession(await unwrap(api.report(props.id)));
  }
  useEffect(() => {
    load();
  }, []);
  if (!session)
    return (
      <Card>
        读取练习…{" "}
        <Button variant="outline" onClick={props.close}>
          返回
        </Button>
      </Card>
    );
  if (session.status === "done")
    return <Report {...props} run={session} reload={load} />;
  return <Quiz {...props} run={session} reload={load} />;
}
