/**
 * Pine Script tokenizer. Pine is line based: a block is a deeper indent by 4 spaces (or a tab);
 * a wrapped line is indented by a count that is not a multiple of 4, or sits inside brackets.
 */

export type ITokType = 'num' | 'str' | 'color' | 'id' | 'kw' | 'op' | 'nl' | 'indent' | 'dedent' | 'eof';

export interface IToken {
    t: ITokType;
    v: string;
    line: number;
}

export class PineError extends Error {
    constructor(message: string, public line = 0) {
        super(line ? `${message} (line ${line})` : message);
    }
}

const KEYWORDS = new Set(['if', 'else', 'for', 'to', 'by', 'while', 'var', 'varip', 'true', 'false', 'and', 'or', 'not',
    'switch', 'break', 'continue', 'import', 'export', 'type', 'method', 'in', 'enum']);
const OPERATORS = [':=', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '=>',
    '+', '-', '*', '/', '%', '<', '>', '=', '?', ':', ',', '(', ')', '[', ']', '.'];

const NUMBER = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/;
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*/;
const COLOR = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?/;

export const pineVersion = (src: string): number => {
    const m = src.match(/\/\/\s*@version\s*=\s*(\d+)/);
    return m ? Number(m[1]) : 1;
};

export function lex(src: string): IToken[] {
    const lines = src.replace(/\r\n?/g, '\n').split('\n');
    const out: IToken[] = [];
    const indents = [0];
    let depth = 0;

    lines.forEach((raw, li) => {
        const line = li + 1;
        let k = 0;
        let col = 0;
        while (k < raw.length && (raw[k] === ' ' || raw[k] === '\t')) {
            col += raw[k] === '\t' ? 4 : 1;
            k++;
        }
        const rest = raw.slice(k);
        if (!rest.trim() || rest.startsWith('//')) {
            return;
        }
        const last = out[out.length - 1];
        const continues = depth > 0 || (out.length > 0 && col % 4 !== 0)
            || (last && last.t === 'op' && [',', '+', '-', '*', '/', '%', '?', ':', '=', ':=', 'and', 'or'].includes(last.v) && col > indents[indents.length - 1] * 4)
            || (last && last.t === 'kw' && (last.v === 'and' || last.v === 'or') && col > indents[indents.length - 1] * 4);
        if (!continues) {
            if (out.length && last.t !== 'nl' && last.t !== 'indent' && last.t !== 'dedent') {
                out.push({t: 'nl', v: '', line: line - 1});
            }
            const level = Math.floor(col / 4);
            const top = indents[indents.length - 1];
            if (level > top) {
                indents.push(level);
                out.push({t: 'indent', v: '', line});
            } else {
                while (level < indents[indents.length - 1]) {
                    indents.pop();
                    out.push({t: 'dedent', v: '', line});
                }
            }
        }
        let i = 0;
        const s = rest;
        while (i < s.length) {
            const ch = s[i];
            if (ch === ' ' || ch === '\t') {
                i++;
                continue;
            }
            if (ch === '/' && s[i + 1] === '/') {
                break;
            }
            const tail = s.slice(i);
            if (ch === '"' || ch === '\'') {
                let j = i + 1;
                let text = '';
                while (j < s.length && s[j] !== ch) {
                    if (s[j] === '\\' && j + 1 < s.length) {
                        const e = s[j + 1];
                        text += e === 'n' ? '\n' : e === 't' ? '\t' : e;
                        j += 2;
                    } else {
                        text += s[j];
                        j++;
                    }
                }
                out.push({t: 'str', v: text, line});
                i = j + 1;
                continue;
            }
            const color = tail.match(COLOR);
            if (ch === '#' && color) {
                out.push({t: 'color', v: color[0], line});
                i += color[0].length;
                continue;
            }
            const num = /[0-9.]/.test(ch) ? tail.match(NUMBER) : null;
            if (num && !(ch === '.' && !/[0-9]/.test(s[i + 1] ?? ''))) {
                out.push({t: 'num', v: num[0], line});
                i += num[0].length;
                continue;
            }
            const id = tail.match(IDENT);
            if (id) {
                out.push({t: KEYWORDS.has(id[0]) ? 'kw' : 'id', v: id[0], line});
                i += id[0].length;
                continue;
            }
            const op = OPERATORS.find((o) => tail.startsWith(o));
            if (!op) {
                throw new PineError(`Unexpected character '${ch}'`, line);
            }
            if (op === '(' || op === '[') {
                depth++;
            } else if (op === ')' || op === ']') {
                depth = Math.max(0, depth - 1);
            }
            out.push({t: 'op', v: op, line});
            i += op.length;
        }
    });
    const end = lines.length;
    if (out.length && out[out.length - 1].t !== 'nl') {
        out.push({t: 'nl', v: '', line: end});
    }
    while (indents.length > 1) {
        indents.pop();
        out.push({t: 'dedent', v: '', line: end});
    }
    out.push({t: 'eof', v: '', line: end});
    return out;
}
