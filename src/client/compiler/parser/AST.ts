import { TokenType, TextPosition, Token } from "../lexer/Token.js";
import { SymbolTable } from "./SymbolTable.js";
import { SQLBaseType, SQLType } from "./SQLTypes.js";
import { Column, Table } from "./SQLTable.js";


export type ASTNode = 
    StatementNode | TermNode | ColumnNode | CreateTableColumnNode
    
    export type StatementNode = SelectNode | UpdateNode | InsertNode | CreateTableNode | CreateViewNode |
            DeleteNode | DropTableNode | AlterTableNode | CreateIndexNode | OmittedStatementNode;

    export type TermNode = BetweenNode | BinaryOpNode | UnaryOpNode | MethodcallNode | 
    ConstantNode | IdentifierNode | DotNode | SelectNode | BracketsNode | StarAttributeNode | SelectNode | ListNode;

    export type TableOrSubqueryNode = SubqueryNode | JoinNode | TableNode;

export type ColumnNode = {
    type: TokenType.column | TokenType.allColumns,
    position: TextPosition,
    term: TermNode,
    distinct: boolean,
    alias?: string,

    // only if type == column:
    termBegin?: TextPosition,
    termEnd?: TextPosition,             // trailing spaces are possible
    nextTokenPosition?: TextPosition    // differs from termEnd if there's a comment after the term
}

export type OmittedStatementNode = {
    type: TokenType.omittedeStatement,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable
}

export type SelectNode = {
    type: TokenType.keywordSelect,
    position: TextPosition,
    endPosition: TextPosition,
    parentStatement: StatementNode,
    symbolTable: SymbolTable,
    
    columnList: ColumnNode[],
    fromNode: TableOrSubqueryNode,
    fromStartPosition?: TextPosition,
    fromEndPosition?: TextPosition,
    whereNode: TermNode,
    groupByNode?: GroupByNode,
    orderByNode?: OrderByNode[],
    limitNode?: LimitNode,
    sqlType?: SQLType,

    hasAggregateFunctions: boolean,

    union?: SelectNode,
    symbolTableEndPosition: TextPosition   // if union != null then symbolTableEndPosition != endPosition
}

export type InsertNode = {
    type: TokenType.keywordInsert,
    position: TextPosition,
    valuesPosition: TextPosition,
    columnsPosition: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,

    table: TableNode,
    columnList: IdentifierNode[],
    values: ConstantNode[][],
    select?: SelectNode
}

export type CreateTableNode = {
    type: TokenType.keywordCreate,
    position: TextPosition,
    endPosition: TextPosition,
    identifier: string,
    symbolTable: SymbolTable,
    ifNotExists: boolean,

    columnList: CreateTableColumnNode[],
    combinedPrimaryKeyColumns: string[],
    primaryKeyName?: string,
    uniqueConstraints: UniqueConstraintInfo[],
    foreignKeyInfoList: ForeignKeyInfo[]
}

export type CreateViewNode = {
    type: TokenType.keywordView,
    position: TextPosition,
    endPosition: TextPosition,
    identifier: string,
    symbolTable: SymbolTable,
    ifNotExists: boolean,

    columnIdentifierList: string[],
    selectStatement: SelectNode
}



export type UniqueConstraintInfo = {
    name?: string,
    columns: string[]
}

export type ForeignKeyInfo = {
    name?: string,      // constraint <name> foreign key...
    columns: NameWithPosition[],
    referencesTable: string,
    referencesColumns: NameWithPosition[] | null,   // empty: the primary key is referenced; null: syntax error
    referencesPosition: TextPosition,
    onDelete?: string
    onUpdate?: string
}

export type CreateTableColumnNode = {
    type: TokenType.columnDef,
    position: TextPosition,
    identifier: string,
    isPrimary: boolean,
    isAutoIncrement: boolean,
    baseType: SQLBaseType,
    parameters?: number[],
    foreignKeyInfo?: ForeignKeyInfo,
    defaultValue?: string,
    notNull: boolean,
    isUnique?: boolean,
    collate?: string,
    referencesPosition?: TextPosition,
}

export type GroupByNode = {
    type: TokenType.keywordGroup,
    position: TextPosition,

    having?: TermNode,
    
    columnList: TermNode[],
}

export type LimitNode = {
    type: TokenType.keywordLimit,
    position: TextPosition,
    numberOfRows: TermNode,
    offset?: TermNode
}

export type OrderByNode = {
    type: TokenType.keywordOrder,
    position: TextPosition,

    column: TermNode
}


export type CreateIndexNode = {
    type: TokenType.keywordIndex,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    indexIdentifier: string,
    tableIdentifier: string,
    columnIdentifier: string,
    unique: boolean
}

export type NameWithPosition = {
    name: string,
    position: TextPosition
}

export type AlterTableAction = {
    position?: TextPosition,
    placementPosition?: TextPosition,   // position of "first" or "after <column>" (MySQL)
    cascadePosition?: TextPosition
} & (
    { kind: "renameTable", newName: NameWithPosition } |
    { kind: "renameColumn", column: NameWithPosition, newName: NameWithPosition } |
    { kind: "addColumn", column: NameWithPosition, columnDef: CreateTableColumnNode } |
    { kind: "dropColumn", column: NameWithPosition } |
    // set data type: only datatype and parameters of columnDef are relevant
    { kind: "setDataType", column: NameWithPosition, columnDef: CreateTableColumnNode } |
    { kind: "modifyColumn", column: NameWithPosition, columnDef: CreateTableColumnNode } |
    { kind: "setDefault", column: NameWithPosition, defaultValue: string, defaultType: SQLBaseType, defaultPosition: TextPosition } |
    { kind: "dropDefault", column: NameWithPosition } |
    { kind: "setNotNull", column: NameWithPosition } |
    { kind: "dropNotNull", column: NameWithPosition } |
    { kind: "addPrimaryKey", constraintName?: string, columns: NameWithPosition[] } |
    { kind: "addForeignKey", foreignKeyInfo: ForeignKeyInfo } |
    { kind: "addIndex", indexName?: NameWithPosition, unique: boolean, columns: NameWithPosition[] } |
    { kind: "dropPrimaryKey" } |
    { kind: "dropConstraint", constraint: NameWithPosition } |
    { kind: "dropForeignKey", constraint: NameWithPosition } |
    { kind: "dropIndex", constraint: NameWithPosition } |
    { kind: "renameIndex", index: NameWithPosition, newName: NameWithPosition } |
    { kind: "tableOption" }     // e.g. auto_increment = 10 in MySQL dumps
)

export type AlterTableNode = {
    type: TokenType.keywordAlter,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    tableIdentifier: string,
    tableIdentifierPosition: TextPosition, 

    // MySQL dumps contain statements with several actions. In the editor only one action per statement is
    // allowed (see SymbolResolver).
    actions: AlterTableAction[],

    /** First syntax error. The editor executes erroneous statements if they are selected together with correct ones. */
    syntaxError?: string
}

export type DropTableNode = {
    type: TokenType.keywordDrop,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    tableIdentifier: string,
    tableIdentifierPosition: TextPosition, 
    ifExists: boolean
}

export type DeleteNode = {
    type: TokenType.keywordDelete,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    tableIdentifier: string,
    tableIdentifierPosition: TextPosition, 
    whereNode: TermNode,
    whereNodeBegin: TextPosition,
    whereNodeEnd: TextPosition  
}

export type UpdateNode = {
    type: TokenType.keywordUpdate,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    tableIdentifier: string,
    tableIdentifierPosition: TextPosition, 
    columnIdentifiers: string[],
    columnIdentifierPositions: TextPosition[],
    values: TermNode[],
    valuePosBegin: TextPosition[],
    valuePosEnd: TextPosition[],
    whereNode: TermNode,
    whereNodeBegin: TextPosition,
    whereNodeEnd: TextPosition  
}

export type DotNode = {
    type: TokenType.dot,
    position: TextPosition,
    identifierLeft: IdentifierNode,
    identifierRight: IdentifierNode,
    columnIdentifier?: string,
    sqlType?: SQLType
}

export type IdentifierNode = {
    type: TokenType.identifier,
    position: TextPosition,
    identifier: string,
    columnIdentifier?: string,
    sqlType?: SQLType
}

export type StarAttributeNode = {
    type: TokenType.allColumns,
    position: TextPosition,
    symbol?: Symbol,
    sqlType?: SQLType
}

export type ConstantNode = {
    type: TokenType.constantNode,
    position: TextPosition,
    sqlType?: SQLType,

    constantType: TokenType,
    constant: any
}

export type MethodcallNode = {
    type: TokenType.callMethod,
    position: TextPosition,
    sqlType?: SQLType,

    parametersPosition?: TextPosition,  // begin of the first parameter (after distinct)
    rightBracketPosition: TextPosition,
    identifier: string,
    operands: TermNode[],
    commaPositions: TextPosition[],
    distinctBeforeParameters: boolean
}

export type UnaryOpNode = {
    type: TokenType.unaryOp,
    position: TextPosition,
    sqlType?: SQLType,

    operator: TokenType,
    operand: TermNode
}

export type BinaryOpNode = {
    type: TokenType.binaryOp,
    position: TextPosition,
    sqlType?: SQLType,

    operator: TokenType,
    firstOperand: TermNode,
    secondOperand: TermNode
}

export type BetweenNode = {
    type: TokenType.keywordBetween,
    position: TextPosition,
    sqlType?: SQLType,

    firstOperand: TermNode,
    secondOperand: TermNode
    thirdOperand: TermNode
}



export type JoinNode = {
    type: TokenType.keywordJoin,
    position: TextPosition,
    sqlType?: SQLType,

    on?: TermNode,

    firstOperand: TableOrSubqueryNode,
    secondOperand: TableOrSubqueryNode
}

export type TableNode = {
    type: TokenType.table,
    position: TextPosition,
    sqlType?: SQLType,

    identifier: string,
    alias: string,
    table?: Table
}

export type ListNode = {
    type: TokenType.list,
    position: TextPosition,
    sqlType?: SQLType,

    elements: ConstantNode[]
}

export type SubqueryNode = {
    type: TokenType.subquery,
    position: TextPosition,
    sqlType?: SQLType,

    query: SelectNode,
    alias: string,
    table?: Table
}

export type BracketsNode = {
    type: TokenType.rightBracket,
    position: TextPosition, // position after right Bracket
    sqlType?: SQLType,

    termInsideBrackets: TermNode

}


