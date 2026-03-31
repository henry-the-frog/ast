// ast.js — AST visitor, transformer, builder, codegen

// Walk an AST tree, calling visitor for each node
export function walk(node, visitor) {
  if (!node || typeof node !== 'object') return;

  const type = node.type;
  if (visitor.enter) visitor.enter(node);
  if (visitor[type]?.enter) visitor[type].enter(node);

  // Walk children
  for (const key of Object.keys(node)) {
    const child = node[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        if (item && typeof item === 'object' && item.type) walk(item, visitor);
      }
    } else if (child && typeof child === 'object' && child.type) {
      walk(child, visitor);
    }
  }

  if (visitor[type]?.exit) visitor[type].exit(node);
  if (visitor.exit) visitor.exit(node);
}

// Transform: returns new tree with transformations applied
export function transform(node, transforms) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(n => transform(n, transforms));

  // Deep clone node
  const newNode = { ...node };

  // Transform children first (bottom-up)
  for (const key of Object.keys(newNode)) {
    const child = newNode[key];
    if (Array.isArray(child)) {
      newNode[key] = child.map(item =>
        item && typeof item === 'object' && item.type ? transform(item, transforms) : item
      );
    } else if (child && typeof child === 'object' && child.type) {
      newNode[key] = transform(child, transforms);
    }
  }

  // Apply transform for this node type
  const fn = transforms[newNode.type];
  if (fn) return fn(newNode) ?? newNode;
  return newNode;
}

// Collect all nodes of specific types
export function collect(node, types) {
  const result = [];
  walk(node, {
    enter(n) { if (types.includes(n.type)) result.push(n); },
  });
  return result;
}

// Count nodes
export function countNodes(node) {
  let count = 0;
  walk(node, { enter() { count++; } });
  return count;
}

// Find first node matching predicate
export function find(node, predicate) {
  let found = null;
  walk(node, {
    enter(n) { if (!found && predicate(n)) found = n; },
  });
  return found;
}

// Simple expression AST builder
export const ast = {
  number: (value) => ({ type: 'NumberLiteral', value }),
  string: (value) => ({ type: 'StringLiteral', value }),
  boolean: (value) => ({ type: 'BooleanLiteral', value }),
  ident: (name) => ({ type: 'Identifier', name }),
  binary: (op, left, right) => ({ type: 'BinaryExpression', op, left, right }),
  unary: (op, argument) => ({ type: 'UnaryExpression', op, argument }),
  call: (callee, args) => ({ type: 'CallExpression', callee, arguments: args }),
  assign: (name, value) => ({ type: 'Assignment', name, value }),
  ifStmt: (test, consequent, alternate = null) => ({ type: 'IfStatement', test, consequent, alternate }),
  block: (body) => ({ type: 'Block', body }),
  program: (body) => ({ type: 'Program', body }),
};

// Simple code generator
export function generate(node) {
  switch (node.type) {
    case 'NumberLiteral': return String(node.value);
    case 'StringLiteral': return `"${node.value}"`;
    case 'BooleanLiteral': return String(node.value);
    case 'Identifier': return node.name;
    case 'BinaryExpression': return `(${generate(node.left)} ${node.op} ${generate(node.right)})`;
    case 'UnaryExpression': return `${node.op}${generate(node.argument)}`;
    case 'CallExpression': return `${generate(node.callee)}(${node.arguments.map(generate).join(', ')})`;
    case 'Assignment': return `${node.name} = ${generate(node.value)}`;
    case 'IfStatement': {
      let code = `if (${generate(node.test)}) ${generate(node.consequent)}`;
      if (node.alternate) code += ` else ${generate(node.alternate)}`;
      return code;
    }
    case 'Block': return `{ ${node.body.map(generate).join('; ')} }`;
    case 'Program': return node.body.map(generate).join('\n');
    default: return '';
  }
}
