import { TextPosition } from "../lexer/Token.js";
import type { TermNode } from "./AST.js";
import { Table, Column } from "./SQLTable.js";

/** Table of a from clause. The same table may occur several times in it, so it can't be identified by the table itself. */
export type FromTable = {
    name?: string,      // name or alias, undefined for a subquery without alias
    table: Table
}

export type Symbol = {
    identifier: string;
    table?: Table;
    column?: Column;
    tableAlias?: string;
    source?: FromTable;
    isColumnAlias?: boolean;    // select <term> as <identifier>
    aliasTerm?: TermNode;
    posOfDefinition: TextPosition;
    referencedOnPositions: TextPosition[];
}

export class SymbolTable {
    parent: SymbolTable; // SymbolTable of parent scope
    positionFrom: TextPosition;
    positionTo: TextPosition;

    childSymbolTables: SymbolTable[] = [];

    /** true for a select statement without (complete) from clause: its columns may belong to any table */
    fromIsMissing: boolean = false;

    /** true while terms are resolved which can't access these symbols */
    isHidden: boolean = false;

    private symbols: Map<string, Symbol[]> = new Map();
    symbolList: Symbol[] = [];

    constructor(parentSymbolTable: SymbolTable, positionFrom: TextPosition, positionTo: TextPosition) {

        this.parent = parentSymbolTable;

        this.positionFrom = positionFrom;
        this.positionTo = positionTo;


        if (this.parent != null) {
            this.parent.childSymbolTables.push(this);
        }
    }

    storeTableSymbols(table: Table){
        this.storeSymbol({
            identifier: table.identifier,
            posOfDefinition: null,
            referencedOnPositions: [],
            table: table
        });

        for (let column of table.columns) {
            this.storeSymbol({
                identifier: column.identifier,
                posOfDefinition: null,
                referencedOnPositions: [],
                column: column
            });
        }
    }

    storeSymbol(symbol: Symbol) {
        let list: Symbol[] = this.symbols.get(symbol.identifier.toLowerCase());
        if (list == null) {
            list = [symbol];
            this.symbols.set(symbol.identifier.toLowerCase(), list);
        } else {
            list.push(symbol);
        }
        this.symbolList.push(symbol);
    }

    findTableAtPosition(line: number, column: number): SymbolTable {

        if (!this.containsPosition(line, column)) {
            return null;
        }

        let shortestSymbolTableContainingPosition = null;
        let shortestPosition = 10000000;

        for (let st of this.childSymbolTables) {
            if (st.containsPosition(line, column)) {
                let st1 = st.findTableAtPosition(line, column);
                if (st1.positionTo.line - st1.positionFrom.line < shortestPosition) {
                    shortestSymbolTableContainingPosition = st1;
                    shortestPosition = st1.positionTo.line - st1.positionFrom.line;
                }
            }
            // if(st.containsPosition(line, column) && st.positionTo.line - st.positionFrom.line < shortestPosition){
            //     shortestSymbolTableContainingPosition = st;
            //     shortestPosition = st.positionTo.line - st.positionFrom.line;
            // }
        }

        if (shortestSymbolTableContainingPosition != null) {
            return shortestSymbolTableContainingPosition;
        } else {
            return this;
        }

    }

    containsPosition(line: number, column: number) {
        if (line < this.positionFrom.line || line > this.positionTo.line) {
            return false;
        }

        if (line == this.positionFrom.line && column < this.positionFrom.column) return false;
        if (line == this.positionTo.line && column > this.positionTo.column + 1) return false;

        return true;

    }

    findTable(identifier: string): Table {
        let tables = this.findTables(identifier);
        if(tables.length == 0) return null;
        return tables[0].table;
    }

    findTables(identifier: string): Symbol[] {

        let symbolTable: SymbolTable = this;
        while(symbolTable != null){

            let symbols = symbolTable.isHidden ? null : symbolTable.symbols.get(identifier.toLowerCase());
            if(symbols != null){
                symbols = symbols.filter(s => s.table != null);
                if(symbols.length > 0){
                    return symbols;
                }
            }

            symbolTable = symbolTable.parent;
        }

        return [];

    }

    findColumn(identifier: string): Symbol[] {

        let symbolTable: SymbolTable = this;
        while(symbolTable != null){

            let symbols = symbolTable.isHidden ? null : symbolTable.symbols.get(identifier.toLowerCase());
            if(symbols != null){
                symbols = symbols.filter(s => s.column != null);
                // columns of tables take precedence over aliases with the same name
                if(symbols.some(s => !s.isColumnAlias)) symbols = symbols.filter(s => !s.isColumnAlias);
                if(symbols.length > 0){
                    return symbols;
                }
            }

            symbolTable = symbolTable.parent;
        }

        return [];

    }

    /** Is there a table whose columns are unknown? */
    containsIncompleteTable(): boolean {
        return !this.isHidden && this.symbolList.some(s => s.table?.isIncomplete) || (this.parent?.containsIncompleteTable() ?? false);
    }

    /** Is this the symbol table of a select statement without from clause or is it inside of such a statement? */
    isInsideSelectWithoutFrom(): boolean {
        return this.fromIsMissing && !this.isHidden || (this.parent?.isInsideSelectWithoutFrom() ?? false);
    }

}

