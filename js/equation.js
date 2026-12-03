import { derivative, parse } from 'mathjs/number';

const operators = ['arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'log', 'ln', 'abs', 'exp'];
const functions = new Set(['asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'log10', 'log', 'abs', 'exp', 'sqrt']);

function expressionText(field) {
  let text = field.text();
  operators.forEach(name => {
    const command = name.split('').join('\\*');
    text = text.replace(new RegExp('\\\\?' + command + '\\s*\\*?', 'g'), name);
  });
  return text.replace(/\\pi\s*|π/g, 'pi').replace(/\|([^|]+)\|/g, 'abs($1)')
    .replace(/\(\*/g, '(').replace(/\*\)/g, ')').replace(/\s+/g, '')
    .replace(/arc(sin|cos|tan)/g, 'a$1').replace(/(sin|cos|tan)\^\(?-1\)?\*?\(/g, 'a$1(')
    .replace(/log\(/g, 'log10(').replace(/ln\(/g, 'log(');
}

export default class Equation {
  constructor(field) {
    const source = expressionText(field);
    if (!source || source.length > 500) throw new Error('Enter a function of x.');
    const node = parse(source);
    node.traverse((part, path, parent) => {
      if (part.isSymbolNode) {
        const isFunction = parent && parent.isFunctionNode && path === 'fn';
        if (isFunction ? functions.has(part.name) : ['x', 'e', 'pi'].includes(part.name)) return;
      } else if (part.isFunctionNode && functions.has(part.name) && part.args.length === 1) return;
      else if (part.isConstantNode || part.isParenthesisNode || part.isOperatorNode) return;
      throw new Error('Use a function of x.');
    });
    this.compiled = node.compile();
    this.label = source.replace(/\^2\b/g, '²').replace(/\^3\b/g, '³').replace(/\*/g, '·').replace(/log\(/g, 'ln(').replace(/log10\(/g, 'log(');
    this.derivative = undefined;
    this.node = node;
  }

  value(x) {
    try {
      const y = this.compiled.evaluate({x});
      return Number.isFinite(y) ? y : NaN;
    } catch (_) { return NaN; }
  }

  slope(x) {
    if (this.derivative === undefined) {
      try { this.derivative = derivative(this.node, 'x').compile(); }
      catch (_) { this.derivative = null; }
    }
    if (this.derivative) {
      try { return this.derivative.evaluate({x}); }
      catch (_) { return NaN; }
    }
    const h = 0.00001 * Math.max(1, Math.abs(x));
    return (this.value(x + h) - this.value(x - h)) / (2 * h);
  }
}
