import { TokenType } from "../lexer/Token.js";
import { DotNode, IdentifierNode, MethodcallNode, TermNode } from "./AST.js";
import { isAggregateFunction } from "./SQLMethods.js";

/** Operands of the given term. Subqueries have none because they are statements on their own. */
export function getOperands(term: TermNode): TermNode[] {
    let operands: TermNode[] = [];

    switch (term?.type) {
        case TokenType.callMethod:
            operands = [...term.operands, ...(term.orderBy ?? []).map(o => o.column), term.filter,
            ...(term.over?.partitionBy ?? []), ...(term.over?.orderBy ?? []).map(o => o.column)];
            break;
        case TokenType.binaryOp:
            operands = [term.firstOperand, term.secondOperand, term.escape];
            break;
        case TokenType.keywordBetween:
            operands = [term.firstOperand, term.secondOperand, term.thirdOperand];
            break;
        case TokenType.unaryOp:
        case TokenType.cast:
            operands = [term.operand];
            break;
        case TokenType.keywordIs:
            operands = [term.operand, term.secondOperand];
            break;
        case TokenType.keywordCase:
            operands = [term.operand, ...term.branches.flatMap(b => [b.when, b.then]), term.elseTerm];
            break;
        case TokenType.rightBracket:
            operands = [term.termInsideBrackets];
            break;
        case TokenType.list:
            operands = term.elements;
            break;
    }

    return operands.filter(o => o != null);
}

/** Returns the first term which meets the condition: the term itself, one of its operands, ... */
export function findTerm(term: TermNode, condition: (term: TermNode) => boolean): TermNode | null {
    if (term == null) return null;
    if (condition(term)) return term;
    for (let operand of getOperands(term)) {
        let found = findTerm(operand, condition);
        if (found != null) return found;
    }
    return null;
}

/** sum(a), but not sum(a) over (...) */
export function isAggregateCall(term: TermNode): term is MethodcallNode {
    return term.type == TokenType.callMethod && term.over == null && isAggregateFunction(term.identifier, term.operands.length);
}

export function isWindowCall(term: TermNode): term is MethodcallNode {
    return term.type == TokenType.callMethod && term.over != null;
}

export function removeBrackets(term: TermNode): TermNode {
    while (term?.type == TokenType.rightBracket) term = term.termInsideBrackets;
    return term;
}

export function isColumn(term: TermNode): term is IdentifierNode | DotNode {
    return term?.type == TokenType.identifier || term?.type == TokenType.dot;
}

export function getColumnIdentifier(node: IdentifierNode | DotNode): string {
    return node.type == TokenType.dot ? node.identifierRight.identifier : node.identifier;
}

/** Compares terms regardless of case and brackets. */
export function isSameTerm(term1: TermNode, term2: TermNode): boolean {
    term1 = removeBrackets(term1);
    term2 = removeBrackets(term2);
    if (term1 == null || term2 == null) return term1 == term2;

    if (isColumn(term1)) {
        return isColumn(term2) && getColumnIdentifier(term1).toLowerCase() == getColumnIdentifier(term2).toLowerCase()
            && (term1.source == null || term2.source == null || term1.source == term2.source);
    }
    if (term1.type != term2.type) return false;

    switch (term1.type) {
        case TokenType.constantNode:
            if (term2.type != TokenType.constantNode || term1.constantType != term2.constantType || term1.constant !== term2.constant) return false;
            break;
        case TokenType.callMethod:
            if (term2.type != TokenType.callMethod || term1.identifier.toLowerCase() != term2.identifier.toLowerCase()
                || term1.distinctBeforeParameters != term2.distinctBeforeParameters || term1.over != null || term2.over != null) return false;
            break;
        case TokenType.binaryOp:
        case TokenType.unaryOp:
            if ((term2.type != TokenType.binaryOp && term2.type != TokenType.unaryOp) || term1.operator != term2.operator) return false;
            break;
        case TokenType.cast:
            if (term2.type != TokenType.cast || term1.datatype?.baseType != term2.datatype?.baseType) return false;
            break;
        case TokenType.keywordSelect:
        case TokenType.keywordExists:
            return term1 == term2;
    }

    let operands1 = getOperands(term1);
    let operands2 = getOperands(term2);
    return operands1.length == operands2.length && operands1.every((operand, i) => isSameTerm(operand, operands2[i]));
}
