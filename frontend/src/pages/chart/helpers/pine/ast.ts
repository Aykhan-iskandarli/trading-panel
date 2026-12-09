// Pine Script syntax tree. Every node that keeps state from bar to bar (calls, history reads,
// declarations) has an id, so each call site keeps its own series, as in Pine.

export type IExpr =
    | {k: 'num'; v: number}
    | {k: 'str'; v: string}
    | {k: 'bool'; v: boolean}
    | {k: 'color'; v: string}
    | {k: 'na'}
    | {k: 'id'; name: string; id: number; line: number}
    | {k: 'call'; callee: string; target: IExpr | null; args: IExpr[]; named: Record<string, IExpr>; id: number; line: number}
    | {k: 'idx'; obj: IExpr; n: IExpr; id: number}
    | {k: 'un'; op: string; e: IExpr}
    | {k: 'bin'; op: string; l: IExpr; r: IExpr}
    | {k: 'tern'; c: IExpr; a: IExpr; b: IExpr}
    | {k: 'tuple'; items: IExpr[]}
    | {k: 'block'; stmt: IStmt};      // if / switch / for used as a value

export interface IParam {
    name: string;
    def: IExpr | null;
}

export type IStmt =
    | {k: 'decl'; mode: 'var' | 'varip' | null; name: string; init: IExpr; id: number; line: number}
    | {k: 'tdecl'; names: string[]; init: IExpr; id: number; line: number}
    | {k: 'assign'; op: string; name: string; value: IExpr; line: number}
    | {k: 'expr'; e: IExpr}
    | {k: 'if'; cond: IExpr; then: IStmt[]; else: IStmt[] | null}
    | {k: 'for'; name: string; from: IExpr; to: IExpr; by: IExpr | null; body: IStmt[]; id: number}
    | {k: 'forin'; index: string | null; item: string; arr: IExpr; body: IStmt[]; id: number}
    | {k: 'while'; cond: IExpr; body: IStmt[]}
    | {k: 'switch'; subject: IExpr | null; cases: {cond: IExpr | null; body: IStmt[]}[]}
    | {k: 'break'}
    | {k: 'continue'}
    | {k: 'fn'; name: string; params: IParam[]; body: IStmt[]; method: boolean}
    | {k: 'nop'};
