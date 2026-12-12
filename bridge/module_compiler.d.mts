declare const moduleToken: unique symbol;

// Native Module may be structurally empty. Only platform and bridge checks
// establish authenticity and compatibility with the required Wasm exports.
export type FlowModule = typeof globalThis extends {
  WebAssembly: { Module: { prototype: infer Module } };
}
  ? Module & object
  : { readonly [moduleToken]: true };

type FlowResponse = typeof globalThis extends {
  Response: { prototype: infer ResponseValue };
}
  ? ResponseValue
  : never;

/** The caller owns fetching. Streaming and compatibility failures reject. */
export function compileFlowModule(
  source: FlowResponse | Promise<FlowResponse>,
): Promise<FlowModule>;
