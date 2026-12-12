import { Canvas } from "@react-three/fiber";
import type { FlowSnapshot } from "web-interactive-flow";
import { useFlowFrame } from "web-interactive-flow/r3f";

type Snapshot = FlowSnapshot<"home" | "about">;
type Props = { reader: { getSnapshot(): Snapshot } };
type Equal<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2)
    ? true : false;
type Check<T extends true> = T;

function Observer({ reader }: Props) {
  useFlowFrame(reader, (snapshot, delta) => {
    type ExactSnapshot = Check<Equal<typeof snapshot, Snapshot>>;
    type ExactDelta = Check<Equal<typeof delta, number>>;
  });
  return <group name="observer" />;
}

export function Scene({ reader }: Props) {
  return <Canvas><Observer reader={reader} /></Canvas>;
}
