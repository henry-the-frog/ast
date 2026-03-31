import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { walk, transform, collect, countNodes, find, ast, generate } from '../src/index.js';

const sample = ast.program([
  ast.assign('x', ast.binary('+', ast.number(1), ast.number(2))),
  ast.assign('y', ast.call(ast.ident('sqrt'), [ast.ident('x')])),
]);

describe('walk', () => {
  it('should visit all nodes', () => {
    const types = [];
    walk(sample, { enter: (n) => types.push(n.type) });
    assert.ok(types.includes('Program'));
    assert.ok(types.includes('NumberLiteral'));
    assert.ok(types.includes('BinaryExpression'));
  });
  it('should call type-specific visitors', () => {
    const numbers = [];
    walk(sample, { NumberLiteral: { enter: (n) => numbers.push(n.value) } });
    assert.deepEqual(numbers, [1, 2]);
  });
});

describe('transform', () => {
  it('should transform nodes', () => {
    const doubled = transform(sample, {
      NumberLiteral: (node) => ({ ...node, value: node.value * 2 }),
    });
    const nums = collect(doubled, ['NumberLiteral']);
    assert.deepEqual(nums.map(n => n.value), [2, 4]);
  });
  it('should not mutate original', () => {
    transform(sample, { NumberLiteral: (n) => ({ ...n, value: 99 }) });
    assert.equal(collect(sample, ['NumberLiteral'])[0].value, 1);
  });
});

describe('collect', () => {
  it('should collect specific types', () => {
    const ids = collect(sample, ['Identifier']);
    assert.ok(ids.some(i => i.name === 'sqrt'));
  });
});

describe('countNodes', () => {
  it('should count all nodes', () => {
    assert.ok(countNodes(sample) > 5);
  });
});

describe('find', () => {
  it('should find matching node', () => {
    const result = find(sample, n => n.type === 'Identifier' && n.name === 'sqrt');
    assert.ok(result);
    assert.equal(result.name, 'sqrt');
  });
  it('should return null if not found', () => {
    assert.equal(find(sample, n => n.type === 'WhileLoop'), null);
  });
});

describe('generate', () => {
  it('should generate code from AST', () => {
    const code = generate(ast.binary('+', ast.number(1), ast.number(2)));
    assert.equal(code, '(1 + 2)');
  });
  it('should generate assignments', () => {
    const code = generate(ast.assign('x', ast.number(42)));
    assert.equal(code, 'x = 42');
  });
  it('should generate function calls', () => {
    const code = generate(ast.call(ast.ident('foo'), [ast.number(1), ast.string('bar')]));
    assert.equal(code, 'foo(1, "bar")');
  });
  it('should generate if statements', () => {
    const code = generate(ast.ifStmt(ast.boolean(true), ast.block([ast.assign('x', ast.number(1))])));
    assert.ok(code.includes('if'));
    assert.ok(code.includes('x = 1'));
  });
  it('should generate full program', () => {
    const code = generate(sample);
    assert.ok(code.includes('x = (1 + 2)'));
    assert.ok(code.includes('y = sqrt(x)'));
  });
});

describe('AST builder', () => {
  it('should create valid AST', () => {
    const node = ast.binary('*', ast.number(3), ast.binary('+', ast.number(1), ast.number(2)));
    assert.equal(node.type, 'BinaryExpression');
    assert.equal(node.left.type, 'NumberLiteral');
  });
});
