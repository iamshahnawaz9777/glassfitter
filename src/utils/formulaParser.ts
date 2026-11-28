/**
 * AntiGravity Formula DSL Parser
 * Safe mathematical expression evaluator without eval().
 * 
 * Supports:
 * - Arithmetic: +, -, *, /, %
 * - Parentheses: ( )
 * - Functions: MIN, MAX, ROUND, ROUNDUP, ROUNDDOWN, CEIL, FLOOR, ABS, IF
 * - Variables: Context lookup (e.g. W, H, N, T, O, FDW, FDH, SDW, SDH, GDW, GDH, CLR, PANEL_WEIGHT)
 */

export interface FormulaEvalResult {
  success: boolean;
  result: number;
  error?: string;
  substitutedExpression?: string;
}

export interface FormulaValidationResult {
  valid: boolean;
  error?: string;
  unknownVariables?: string[];
}

// Token types
type TokenType = 'NUMBER' | 'VARIABLE' | 'OPERATOR' | 'FUNCTION' | 'LPAREN' | 'RPAREN' | 'COMMA';

interface Token {
  type: TokenType;
  value: string;
}

const SUPPORTED_FUNCTIONS = new Set([
  'MIN', 'MAX', 'ROUND', 'ROUNDUP', 'ROUNDDOWN', 'CEIL', 'FLOOR', 'ABS', 'IF'
]);

/**
 * Tokenize a formula string
 */
function tokenize(formula: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  
  while (i < formula.length) {
    const char = formula[i];
    
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    
    // Numbers
    if (/[0-9.]/.test(char)) {
      let numStr = '';
      while (i < formula.length && /[0-9.]/.test(formula[i])) {
        numStr += formula[i];
        i++;
      }
      tokens.push({ type: 'NUMBER', value: numStr });
      continue;
    }
    
    // Identifiers (Variables or Functions)
    if (/[a-zA-Z_]/.test(char)) {
      let ident = '';
      while (i < formula.length && /[a-zA-Z0-9_]/.test(formula[i])) {
        ident += formula[i];
        i++;
      }
      const upperIdent = ident.toUpperCase();
      if (SUPPORTED_FUNCTIONS.has(upperIdent)) {
        tokens.push({ type: 'FUNCTION', value: upperIdent });
      } else {
        tokens.push({ type: 'VARIABLE', value: upperIdent });
      }
      continue;
    }
    
    // Operators
    if (['+', '-', '*', '/', '%', '^'].includes(char)) {
      tokens.push({ type: 'OPERATOR', value: char });
      i++;
      continue;
    }

    // Comparison Operators (>=, <=, ==, !=, >, <)
    if (['>', '<', '=', '!'].includes(char)) {
      let op = char;
      if (i + 1 < formula.length && formula[i + 1] === '=') {
        op += '=';
        i++;
      }
      tokens.push({ type: 'OPERATOR', value: op });
      i++;
      continue;
    }
    
    // Parentheses & Comma
    if (char === '(') {
      tokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }
    if (char === ')') {
      tokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }
    if (char === ',') {
      tokens.push({ type: 'COMMA', value: ',' });
      i++;
      continue;
    }
    
    throw new Error(`Unexpected character in formula: '${char}'`);
  }
  
  return tokens;
}

/**
 * Evaluates tokens with context variable dictionary
 */
function parseAndEvaluate(tokens: Token[], context: Record<string, number>): number {
  let pos = 0;
  
  function peek(): Token | undefined {
    return tokens[pos];
  }
  
  function consume(expectedType?: TokenType): Token {
    const tok = tokens[pos];
    if (!tok) {
      throw new Error("Unexpected end of formula");
    }
    if (expectedType && tok.type !== expectedType) {
      throw new Error(`Expected token type ${expectedType} but got ${tok.type} ('${tok.value}')`);
    }
    pos++;
    return tok;
  }

  // Expression grammar:
  // Expression -> Comparison
  // Comparison -> Addition ( ('>' | '<' | '>=' | '<=' | '==' | '!=') Addition )*
  // Addition   -> Multiplication ( ('+' | '-') Multiplication )*
  // Multiplication -> Primary ( ('*' | '/' | '%') Primary )*
  // Primary    -> NUMBER | VARIABLE | FUNCTION '(' Args ')' | '(' Expression ')' | '-' Primary

  function parseExpression(): number {
    return parseComparison();
  }

  function parseComparison(): number {
    let left = parseAddition();
    while (peek() && peek()!.type === 'OPERATOR' && ['>', '<', '>=', '<=', '==', '!='].includes(peek()!.value)) {
      const op = consume().value;
      const right = parseAddition();
      if (op === '>') left = left > right ? 1 : 0;
      else if (op === '<') left = left < right ? 1 : 0;
      else if (op === '>=') left = left >= right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else if (op === '==' || op === '=') left = left === right ? 1 : 0;
      else if (op === '!=') left = left !== right ? 1 : 0;
    }
    return left;
  }

  function parseAddition(): number {
    let left = parseMultiplication();
    while (peek() && peek()!.type === 'OPERATOR' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value;
      const right = parseMultiplication();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMultiplication(): number {
    let left = parsePrimary();
    while (peek() && peek()!.type === 'OPERATOR' && ['*', '/', '%', '^'].includes(peek()!.value)) {
      const op = consume().value;
      const right = parsePrimary();
      if (op === '*') left = left * right;
      else if (op === '/') {
        if (right === 0) throw new Error("Division by zero in formula");
        left = left / right;
      }
      else if (op === '%') left = left % right;
      else if (op === '^') left = Math.pow(left, right);
    }
    return left;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) {
      throw new Error("Unexpected end of expression");
    }

    // Unary minus/plus
    if (tok.type === 'OPERATOR' && (tok.value === '-' || tok.value === '+')) {
      const op = consume().value;
      const val = parsePrimary();
      return op === '-' ? -val : val;
    }

    if (tok.type === 'NUMBER') {
      consume();
      return parseFloat(tok.value);
    }

    if (tok.type === 'VARIABLE') {
      const varToken = consume();
      const varName = varToken.value;
      if (context[varName] !== undefined) {
        return context[varName];
      }
      // Check case-insensitive match in context or domain alias
      let key = Object.keys(context).find(k => k.toUpperCase() === varName);
      if (!key) {
        if (['SHUTTERW', 'SASH_W', 'SHUTTER_W', 'SW'].includes(varName)) {
          key = Object.keys(context).find(k => ['SASH_WIDTH', 'SHUTTERW', 'SHUTTER_W'].includes(k.toUpperCase()));
        } else if (['SHUTTERH', 'SASH_H', 'SHUTTER_H', 'SH'].includes(varName)) {
          key = Object.keys(context).find(k => ['SASH_HEIGHT', 'SHUTTERH', 'SHUTTER_H'].includes(k.toUpperCase()));
        } else if (['GLASSW', 'GLASS_W', 'GW'].includes(varName)) {
          key = Object.keys(context).find(k => ['GLASS_WIDTH', 'GLASSW'].includes(k.toUpperCase()));
        } else if (['GLASSH', 'GLASS_H', 'GH'].includes(varName)) {
          key = Object.keys(context).find(k => ['GLASS_HEIGHT', 'GLASSH'].includes(k.toUpperCase()));
        }
      }
      if (key !== undefined && context[key] !== undefined) {
        return context[key];
      }
      throw new Error(`Undefined variable '${varName}' in formula`);
    }

    if (tok.type === 'FUNCTION') {
      const funcToken = consume();
      const funcName = funcToken.value;
      consume('LPAREN');
      const args: number[] = [];
      if (peek() && peek()!.type !== 'RPAREN') {
        args.push(parseExpression());
        while (peek() && peek()!.type === 'COMMA') {
          consume('COMMA');
          args.push(parseExpression());
        }
      }
      consume('RPAREN');

      switch (funcName) {
        case 'MIN':
          if (args.length === 0) throw new Error("MIN requires at least 1 argument");
          return Math.min(...args);
        case 'MAX':
          if (args.length === 0) throw new Error("MAX requires at least 1 argument");
          return Math.max(...args);
        case 'ROUND':
          return Math.round(args[0] || 0);
        case 'ROUNDUP':
        case 'CEIL':
          return Math.ceil(args[0] || 0);
        case 'ROUNDDOWN':
        case 'FLOOR':
          return Math.floor(args[0] || 0);
        case 'ABS':
          return Math.abs(args[0] || 0);
        case 'IF':
          // IF(cond, val_true, val_false)
          if (args.length < 3) throw new Error("IF function requires 3 arguments: IF(condition, true_value, false_value)");
          return args[0] ? args[1] : args[2];
        default:
          throw new Error(`Unsupported function '${funcName}'`);
      }
    }

    if (tok.type === 'LPAREN') {
      consume('LPAREN');
      const val = parseExpression();
      consume('RPAREN');
      return val;
    }

    throw new Error(`Unexpected token '${tok.value}' (${tok.type})`);
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error(`Unexpected extra tokens after expression starting at '${tokens[pos].value}'`);
  }
  return result;
}

/**
 * Safely evaluate a formula expression string against a variable context map
 */
export function evaluateFormulaDSL(
  formula: string,
  context: Record<string, number> = {}
): FormulaEvalResult {
  if (!formula || typeof formula !== 'string' || formula.trim() === '') {
    return { success: false, result: 0, error: 'Empty formula string' };
  }

  try {
    const tokens = tokenize(formula);
    
    // Create substituted string preview for Calculation Trace
    let substituted = formula;
    Object.entries(context).forEach(([k, v]) => {
      const valStr = (v !== undefined && v !== null) ? String(v) : '0';
      const regex = new RegExp(`\\b${k}\\b`, 'gi');
      substituted = substituted.replace(regex, valStr);
    });

    const val = parseAndEvaluate(tokens, context);
    if (isNaN(val) || !isFinite(val)) {
      return {
        success: false,
        result: 0,
        error: 'Formula evaluated to invalid number (NaN or Infinity)',
        substitutedExpression: substituted
      };
    }

    return {
      success: true,
      result: Number(val.toFixed(2)),
      substitutedExpression: substituted
    };
  } catch (err: any) {
    return {
      success: false,
      result: 0,
      error: err?.message || 'Formula evaluation error'
    };
  }
}

/**
 * Validates syntax of a formula and checks if all variables used are allowed
 */
export function validateFormulaSyntax(
  formula: string,
  allowedVars: string[] = []
): FormulaValidationResult {
  if (!formula || formula.trim() === '') {
    return { valid: false, error: 'Formula expression cannot be empty' };
  }

  try {
    const tokens = tokenize(formula);
    const unknownVars: string[] = [];
    const allowedSet = new Set(allowedVars.map(v => v.toUpperCase()));

    tokens.forEach(tok => {
      if (tok.type === 'VARIABLE') {
        const uppercaseVar = tok.value.toUpperCase();
        if (allowedVars.length > 0 && !allowedSet.has(uppercaseVar)) {
          if (!unknownVars.includes(tok.value)) {
            unknownVars.push(tok.value);
          }
        }
      }
    });

    if (unknownVars.length > 0) {
      return {
        valid: false,
        error: `Unknown variable(s): ${unknownVars.join(', ')}`,
        unknownVariables: unknownVars
      };
    }

    // Dry run with dummy numbers for allowed variables
    const dummyContext: Record<string, number> = {};
    allowedVars.forEach(v => { dummyContext[v.toUpperCase()] = 100; });
    // Add common defaults
    ['W', 'H', 'N', 'T', 'O', 'FDW', 'FDH', 'SDW', 'SDH', 'GDW', 'GDH', 'CLR', 'PANEL_WEIGHT', 'GLASS_THICKNESS', 'SASH_WIDTH', 'SASH_HEIGHT', 'SHUTTERW', 'SHUTTERH', 'GLASSW', 'GLASSH', 'OUTERW', 'OUTERH', 'PANELINDEX', 'ISFIXEDPANEL', 'GLASSPERIMETERM', 'SASHPERIMETERM', 'FRAMEPERIMETERM', 'MOVING_PANELS'].forEach(v => {
      if (dummyContext[v] === undefined) dummyContext[v] = 100;
    });

    const res = parseAndEvaluate(tokens, dummyContext);
    if (isNaN(res) || !isFinite(res)) {
      return { valid: false, error: 'Formula produces NaN or non-numeric result' };
    }

    return { valid: true };
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Formula syntax error' };
  }
}
