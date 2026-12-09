import {IExpr, IParam, IStmt} from './ast';
import {IToken, lex, PineError} from './lexer';

// Words that only name a type in declarations ("float x = ...", "var line l = na").
const TYPE_WORDS = new Set(['int', 'float', 'bool', 'color', 'string', 'line', 'label', 'box', 'table', 'linefill',
    'polyline', 'array', 'matrix', 'map', 'series', 'simple', 'const', 'chart']);

const BINARY: string[][] = [['or'], ['and'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];

export function parse(src: string): IStmt[] {
    return new Parser(lex(src)).program();
}

class Parser {
    private pos = 0;
    private nextId = 1;

    constructor(private readonly toks: IToken[]) {
    }

    program(): IStmt[] {
        const out: IStmt[] = [];
        while (!this.at('eof')) {
            if (this.at('nl') || this.at('dedent') || this.at('indent')) {
                this.pos++;
                continue;
            }
            out.push(this.statement());
        }
        return out;
    }

    // ---- token helpers ----

    private get tok(): IToken {
        return this.toks[this.pos];
    }

    private peek(k = 1): IToken {
        return this.toks[Math.min(this.pos + k, this.toks.length - 1)];
    }

    private at(t: IToken['t'], v?: string): boolean {
        return this.tok.t === t && (v === undefined || this.tok.v === v);
    }

    private isOp(v: string, k = 0): boolean {
        const t = this.peek(k);
        return t.t === 'op' && t.v === v;
    }

    private eat(t: IToken['t'], v?: string): IToken {
        if (!this.at(t, v)) {
            throw new PineError(`Expected ${v ?? t}, found '${this.tok.v || this.tok.t}'`, this.tok.line);
        }
        return this.toks[this.pos++];
    }

    private id(): number {
        return this.nextId++;
    }

    private endLine() {
        if (this.at('nl')) {
            this.pos++;
        } else if (!this.at('dedent') && !this.at('eof')) {
            throw new PineError(`Unexpected '${this.tok.v}'`, this.tok.line);
        }
    }

    // An indented block after a header line.
    private block(): IStmt[] {
        this.eat('nl');
        this.eat('indent');
        const out: IStmt[] = [];
        while (!this.at('dedent') && !this.at('eof')) {
            if (this.at('nl')) {
                this.pos++;
                continue;
            }
            out.push(this.statement());
        }
        if (this.at('dedent')) {
            this.pos++;
        }
        return out;
    }

    // ---- statements ----

    statement(): IStmt {
        const t = this.tok;
        if (t.t === 'kw') {
            switch (t.v) {
                case 'if':
                    return this.ifStmt();
                case 'for':
                    return this.forStmt();
                case 'while': {
                    this.pos++;
                    const cond = this.expr();
                    return {k: 'while', cond, body: this.block()};
                }
                case 'switch':
                    return this.switchStmt();
                case 'break':
                case 'continue':
                    this.pos++;
                    this.endLine();
                    return {k: t.v};
                case 'export':
                    this.pos++;
                    return this.statement();
                case 'method':
                    this.pos++;
                    return this.fnDef(true);
                case 'import':
                    throw new PineError('Libraries (import) are not supported yet', t.line);
                case 'type':
                case 'enum':
                    throw new PineError(`User-defined types (${t.v}) are not supported yet`, t.line);
                default:
                    break;
            }
        }
        if (t.t === 'id' && this.isOp('(', 1) && this.isFnDef()) {
            return this.fnDef(false);
        }
        if (t.t === 'op' && t.v === '[' && this.isTupleDecl()) {
            return this.tupleDecl();
        }
        const decl = this.tryDecl();
        if (decl) {
            return decl;
        }
        if (t.t === 'id' && this.peek().t === 'op' && [':=', '+=', '-=', '*=', '/=', '%='].includes(this.peek().v)) {
            const name = this.eat('id').v;
            const op = this.eat('op').v;
            const value = this.valueOrBlock();
            if (value.k !== 'block') {
                this.endLine();
            }
            return {k: 'assign', op, name, value, line: t.line};
        }
        const e = this.expr();
        // a.b := x (fields of objects) is not supported yet
        if (this.at('op', ':=')) {
            throw new PineError('Assigning to fields is not supported yet', t.line);
        }
        this.endLine();
        return {k: 'expr', e};
    }

    private isFnDef(): boolean {
        let depth = 0;
        for (let i = this.pos + 1; i < this.toks.length; i++) {
            const t = this.toks[i];
            if (t.t === 'nl' || t.t === 'eof') {
                return false;
            }
            if (t.t === 'op' && (t.v === '(' || t.v === '[')) {
                depth++;
            } else if (t.t === 'op' && (t.v === ')' || t.v === ']')) {
                depth--;
                if (depth === 0) {
                    const next = this.toks[i + 1];
                    return next?.t === 'op' && next.v === '=>';
                }
            }
        }
        return false;
    }

    private isTupleDecl(): boolean {
        let depth = 0;
        for (let i = this.pos; i < this.toks.length; i++) {
            const t = this.toks[i];
            if (t.t === 'nl' || t.t === 'eof') {
                return false;
            }
            if (t.t === 'op' && t.v === '[') {
                depth++;
            } else if (t.t === 'op' && t.v === ']') {
                depth--;
                if (depth === 0) {
                    const next = this.toks[i + 1];
                    return next?.t === 'op' && (next.v === '=' || next.v === ':=');
                }
            }
        }
        return false;
    }

    private fnDef(method: boolean): IStmt {
        const name = this.eat('id').v;
        this.eat('op', '(');
        const params: IParam[] = [];
        while (!this.isOp(')')) {
            const words: string[] = [];
            while (this.at('id') || this.at('kw')) {
                words.push(this.tok.v);
                this.pos++;
                this.skipGeneric();
            }
            const pname = words[words.length - 1];
            if (!pname) {
                throw new PineError('Bad parameter', this.tok.line);
            }
            let def: IExpr | null = null;
            if (this.isOp('=')) {
                this.pos++;
                def = this.expr();
            }
            params.push({name: pname, def});
            if (this.isOp(',')) {
                this.pos++;
            }
        }
        this.eat('op', ')');
        this.eat('op', '=>');
        let body: IStmt[];
        if (this.at('nl')) {
            body = this.block();
        } else {
            const e = this.valueOrBlock();
            if (e.k !== 'block') {
                this.endLine();
            }
            body = [{k: 'expr', e}];
        }
        return {k: 'fn', name, params, body, method};
    }

    // Skips a type argument list ("<float>", "<string, float>") when the token after it is the expected one.
    private skipGeneric(follow: 'call' | 'name' = 'name') {
        if (!this.isOp('<')) {
            return;
        }
        let i = this.pos + 1;
        let depth = 1;
        while (i < this.toks.length && depth > 0) {
            const t = this.toks[i];
            if (t.t === 'op' && t.v === '<') {
                depth++;
            } else if (t.t === 'op' && t.v === '>') {
                depth--;
            } else if (!(t.t === 'id' || (t.t === 'op' && (t.v === ',' || t.v === '.')))) {
                return;
            }
            i++;
        }
        const next = this.toks[i];
        const ok = follow === 'call' ? next?.t === 'op' && next.v === '(' : next?.t === 'id';
        if (ok) {
            this.pos = i;
        }
    }

    private tupleDecl(): IStmt {
        const line = this.tok.line;
        this.eat('op', '[');
        const names: string[] = [];
        while (!this.isOp(']')) {
            names.push(this.eat('id').v);
            if (this.isOp(',')) {
                this.pos++;
            }
        }
        this.eat('op', ']');
        this.pos++;     // = or :=
        const init = this.valueOrBlock();
        if (init.k !== 'block') {
            this.endLine();
        }
        return {k: 'tdecl', names, init, id: this.id(), line};
    }

    // [var|varip] [type words] name = value
    private tryDecl(): IStmt | null {
        const start = this.pos;
        const line = this.tok.line;
        let mode: 'var' | 'varip' | null = null;
        if (this.at('kw', 'var') || this.at('kw', 'varip')) {
            mode = this.tok.v as 'var' | 'varip';
            this.pos++;
        }
        // type words: an id followed by another id (or a generic), e.g. "float x", "array<float> a", "chart.point p"
        while (this.at('id') && TYPE_WORDS.has(this.tok.v)) {
            const save = this.pos;
            this.pos++;
            if (this.isOp('.') && this.peek().t === 'id') {
                this.pos += 2;
            }
            this.skipGeneric();
            if (!this.at('id')) {
                this.pos = save;
                break;
            }
        }
        if (this.at('id') && this.isOp('=', 1)) {
            const name = this.eat('id').v;
            this.pos++;
            const init = this.valueOrBlock();
            if (init.k !== 'block') {
                this.endLine();
            }
            return {k: 'decl', mode, name, init, id: this.id(), line};
        }
        this.pos = start;
        return null;
    }

    private valueOrBlock(): IExpr {
        if (this.at('kw', 'if') || this.at('kw', 'switch') || this.at('kw', 'for') || this.at('kw', 'while')) {
            return {k: 'block', stmt: this.statement()};
        }
        return this.expr();
    }

    private ifStmt(): IStmt {
        this.eat('kw', 'if');
        const cond = this.expr();
        const then = this.block();
        let otherwise: IStmt[] | null = null;
        if (this.at('kw', 'else')) {
            this.pos++;
            otherwise = this.at('kw', 'if') ? [this.ifStmt()] : this.block();
        }
        return {k: 'if', cond, then, else: otherwise};
    }

    private forStmt(): IStmt {
        this.eat('kw', 'for');
        if (this.isOp('[')) {
            this.pos++;
            const index = this.eat('id').v;
            this.eat('op', ',');
            const item = this.eat('id').v;
            this.eat('op', ']');
            this.eat('kw', 'in');
            const arr = this.expr();
            return {k: 'forin', index, item, arr, body: this.block(), id: this.id()};
        }
        const name = this.eat('id').v;
        if (this.at('kw', 'in')) {
            this.pos++;
            const arr = this.expr();
            return {k: 'forin', index: null, item: name, arr, body: this.block(), id: this.id()};
        }
        this.eat('op', '=');
        const from = this.expr();
        this.eat('kw', 'to');
        const to = this.expr();
        let by: IExpr | null = null;
        if (this.at('kw', 'by')) {
            this.pos++;
            by = this.expr();
        }
        return {k: 'for', name, from, to, by, body: this.block(), id: this.id()};
    }

    private switchStmt(): IStmt {
        this.eat('kw', 'switch');
        const subject = this.at('nl') ? null : this.expr();
        this.eat('nl');
        this.eat('indent');
        const cases: {cond: IExpr | null; body: IStmt[]}[] = [];
        while (!this.at('dedent') && !this.at('eof')) {
            if (this.at('nl')) {
                this.pos++;
                continue;
            }
            let cond: IExpr | null = null;
            if (!this.isOp('=>')) {
                cond = this.expr();
            }
            this.eat('op', '=>');
            let body: IStmt[];
            if (this.at('nl')) {
                body = this.block();
            } else {
                body = [this.statement()];
            }
            cases.push({cond, body});
        }
        if (this.at('dedent')) {
            this.pos++;
        }
        return {k: 'switch', subject, cases};
    }

    // ---- expressions ----

    expr(): IExpr {
        const c = this.binary(0);
        if (this.isOp('?')) {
            this.pos++;
            const a = this.expr();
            this.eat('op', ':');
            const b = this.expr();
            return {k: 'tern', c, a, b};
        }
        return c;
    }

    private binary(level: number): IExpr {
        if (level >= BINARY.length) {
            return this.unary();
        }
        let l = this.binary(level + 1);
        for (;;) {
            const t = this.tok;
            const ops = BINARY[level];
            if ((t.t === 'op' || t.t === 'kw') && ops.includes(t.v)) {
                this.pos++;
                const r = this.binary(level + 1);
                l = {k: 'bin', op: t.v, l, r};
            } else {
                return l;
            }
        }
    }

    private unary(): IExpr {
        if (this.at('kw', 'not')) {
            this.pos++;
            return {k: 'un', op: 'not', e: this.unary()};
        }
        if (this.isOp('-') || this.isOp('+')) {
            const op = this.tok.v;
            this.pos++;
            return {k: 'un', op, e: this.unary()};
        }
        return this.postfix();
    }

    private postfix(): IExpr {
        let e = this.primary();
        for (;;) {
            if (this.isOp('[')) {
                this.pos++;
                const n = this.expr();
                this.eat('op', ']');
                e = {k: 'idx', obj: e, n, id: this.id()};
            } else if (this.isOp('.') && this.peek().t === 'id') {
                // a method / member of a value: (expr).name(...)
                this.pos++;
                const name = this.eat('id').v;
                this.skipGeneric('call');
                if (this.isOp('(')) {
                    e = this.call(name, e);
                } else {
                    e = {k: 'call', callee: `.${name}`, target: e, args: [], named: {}, id: this.id(), line: this.tok.line};
                }
            } else {
                return e;
            }
        }
    }

    private call(callee: string, target: IExpr | null): IExpr {
        const line = this.tok.line;
        this.eat('op', '(');
        const args: IExpr[] = [];
        const named: Record<string, IExpr> = {};
        while (!this.isOp(')')) {
            if (this.at('id') && this.isOp('=', 1)) {
                const key = this.eat('id').v;
                this.pos++;
                named[key] = this.expr();
            } else {
                args.push(this.expr());
            }
            if (this.isOp(',')) {
                this.pos++;
            } else if (!this.isOp(')')) {
                throw new PineError(`Expected ',' or ')' in call of ${callee}`, this.tok.line);
            }
        }
        this.eat('op', ')');
        return {k: 'call', callee, target, args, named, id: this.id(), line};
    }

    private primary(): IExpr {
        const t = this.tok;
        if (t.t === 'num') {
            this.pos++;
            return {k: 'num', v: Number(t.v)};
        }
        if (t.t === 'str') {
            this.pos++;
            return {k: 'str', v: t.v};
        }
        if (t.t === 'color') {
            this.pos++;
            return {k: 'color', v: t.v};
        }
        if (t.t === 'kw' && (t.v === 'true' || t.v === 'false')) {
            this.pos++;
            return {k: 'bool', v: t.v === 'true'};
        }
        if (t.t === 'op' && t.v === '(') {
            this.pos++;
            const e = this.expr();
            this.eat('op', ')');
            return e;
        }
        if (t.t === 'op' && t.v === '[') {
            this.pos++;
            const items: IExpr[] = [];
            while (!this.isOp(']')) {
                items.push(this.expr());
                if (this.isOp(',')) {
                    this.pos++;
                }
            }
            this.eat('op', ']');
            return {k: 'tuple', items};
        }
        if (t.t === 'kw' && (t.v === 'if' || t.v === 'switch')) {
            return {k: 'block', stmt: this.statement()};
        }
        if (t.t === 'id') {
            this.pos++;
            let name = t.v;
            while (this.isOp('.') && this.peek().t === 'id') {
                this.pos++;
                name += `.${this.eat('id').v}`;
            }
            if (name === 'na' && !this.isOp('(')) {
                return {k: 'na'};
            }
            if (name.endsWith('.new') || TYPE_WORDS.has(name.split('.')[0])) {
                this.skipGeneric('call');
            }
            if (this.isOp('(')) {
                return this.call(name, null);
            }
            return {k: 'id', name, id: this.id(), line: t.line};
        }
        throw new PineError(`Unexpected '${t.v || t.t}'`, t.line);
    }
}
