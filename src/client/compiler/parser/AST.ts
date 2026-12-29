import { TokenType, TextPosition } from "../lexer/Token.js";
import { FromTable, SymbolTable } from "./SymbolTable.js";
import { SQLBaseType, SQLType } from "./SQLTypes.js";
import { Table } from "./SQLTable.js";


export type ASTNode = 
    StatementNode | TermNode | ColumnNode | CreateTableColumnNode
    
    export type StatementNode = SelectNode | UpdateNode | InsertNode | CreateTableNode | CreateViewNode |
            DeleteNode | DropTableNode | DropIndexNode | AlterTableNode | CreateIndexNode | OmittedStatementNode;

    export type TermNode = BetweenNode | BinaryOpNode | UnaryOpNode | IsNode | MethodcallNode | CaseNode | CastNode | ExistsNode |
    ConstantNode | IdentifierNode | DotNode | BracketsNode | StarAttributeNode | SelectNode | ListNode | DefaultValueNode;

    export type TableOrSubqueryNode = SubqueryNode | JoinNode | TableNode;

export type ColumnNode = {
    type: TokenType.column | TokenType.allColumns,
    position: TextPosition,
    term: TermNode,
    alias?: string,
    table?: IdentifierNode,     // only if type == allColumns: t.*

    // only if type == column:
    termBegin?: TextPosition,
    termEnd?: TextPosition,             // begin of the comment after the term or of the next token
    nextTokenPosition?: TextPosition
}

export type OmittedStatementNode = {
    type: TokenType.omittedeStatement,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    isRollback?: boolean
}

/** intersect all and except all are not supported by SQLite */
export type SetOperator = "union" | "union all" | "intersect" | "except";

/** with <name>(<columns>) as (<query>) */
export type CommonTableNode = {
    name: string,
    position: TextPosition,
    columns: NameWithPosition[],
    query: SelectNode,
    isRecursive: boolean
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
    havingNode?: TermNode,
    orderByNode?: OrderByNode[],
    limitNode?: LimitNode,
    windows?: WindowDefinitionNode[],
    sqlType?: SQLType,

    values?: TermNode[][],      // values (1, 2), (3, 4) instead of select

    commonTables?: CommonTableNode[],

    // select ... union select ... intersect select ... is a chain. Order by and limit belong to the whole chain, but are stored
    // in its last node.
    union?: SelectNode,
    setOperator?: SetOperator,  // between this node and the next one (union)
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
    values: TermNode[][],
    select?: SelectNode,
    replacesRecords?: boolean   // insert ignore, insert or replace, replace into: records may be omitted or replaced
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
    foreignKeyInfoList: ForeignKeyInfo[],
    checks: CheckInfo[],
    keyColumns: NameWithPosition[],     // columns of primary key(...) and unique(...)
    asSelect?: SelectNode               // create table t as select ...
}

export type CheckInfo = {
    name?: string,
    term: TermNode,
    getText: () => string               // for SQLite, without brackets
}

export type CreateViewNode = {
    type: TokenType.keywordView,
    position: TextPosition,
    endPosition: TextPosition,
    identifier: string,
    identifierPosition: TextPosition,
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
    isDeferred?: boolean    // deferrable initially deferred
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
    checks?: CheckInfo[],
    isUnique?: boolean,
    collate?: string,
    referencesPosition?: TextPosition,
    binaryLength?: number,      // only in imports: length of the types binary and varbinary
}

export type GroupByNode = {
    type: TokenType.keywordGroup,
    position: TextPosition,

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
    orderPosition: TextPosition,    // of the keyword order

    column: TermNode
}


export type CreateIndexNode = {
    type: TokenType.keywordIndex,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    indexIdentifier: NameWithPosition,
    tableIdentifier: NameWithPosition,
    columns: NameWithPosition[],
    unique: boolean,
    ifNotExists: boolean
}

export type DropIndexNode = {
    type: TokenType.dropIndex,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    indexIdentifier: NameWithPosition,
    ifExists: boolean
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
    ifExists: boolean,
    isView: boolean
}

export type DeleteNode = {
    type: TokenType.keywordDelete,
    position: TextPosition,
    endPosition: TextPosition,
    symbolTable: SymbolTable,
    tableIdentifier: string,
    tableIdentifierPosition: TextPosition, 
    alias?: string,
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
    alias?: string,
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
    source?: FromTable,         // table which contains the column
    sqlType?: SQLType
}

export type IdentifierNode = {
    type: TokenType.identifier,
    position: TextPosition,
    identifier: string,
    isDoubleQuoted?: boolean,
    columnIdentifier?: string,
    source?: FromTable,         // table which contains the column
    aliasTerm?: TermNode,       // if the identifier is the alias of a selected column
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
    constant: any,
    hasSign?: boolean,          // -5 is one constant
    datatype?: "date" | "time" | "timestamp"    // date '2025-01-31'
    binaryText?: string,        // content of _binary '...' (MySQL)
    literal?: string            // replaces _binary '...', see MySqlImporter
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
    distinctBeforeParameters: boolean,

    orderBy?: OrderByNode[],            // group_concat(a order by b)
    filter?: TermNode,                  // filter (where ...)
    over?: WindowDefinitionNode,
    nextTokenPosition?: TextPosition    // after the whole call including filter and over
}

export type WindowDefinitionNode = {
    type: TokenType.windowDefinition,
    position: TextPosition,
    name?: string,                      // over <name> or window <name> as (...)
    partitionBy: TermNode[],
    orderBy: OrderByNode[]
}

/** is [not] true, is [not] false, is [not] unknown, is [not] distinct from <secondOperand> */
export type IsNode = {
    type: TokenType.keywordIs,
    position: TextPosition,
    sqlType?: SQLType,

    kind: "boolean" | "distinct",
    operand: TermNode,
    secondOperand?: TermNode
}

export type CaseNode = {
    type: TokenType.keywordCase,
    position: TextPosition,
    sqlType?: SQLType,

    operand?: TermNode,         // case <operand> when ...
    branches: { when: TermNode, then: TermNode }[],
    elseTerm?: TermNode
}

export type CastNode = {
    type: TokenType.cast,
    position: TextPosition,
    sqlType?: SQLType,

    operand: TermNode,
    datatype: CreateTableColumnNode     // only baseType and parameters are relevant
}

export type ExistsNode = {
    type: TokenType.keywordExists,
    position: TextPosition,
    sqlType?: SQLType,

    query: SelectNode
}

/** insert into t values (default, ...), update t set a = default */
export type DefaultValueNode = {
    type: TokenType.keywordDefault,
    position: TextPosition,
    sqlType?: SQLType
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
    secondOperand: TermNode,
    escape?: TermNode           // like ... escape ...
}

export type BetweenNode = {
    type: TokenType.keywordBetween,
    position: TextPosition,
    sqlType?: SQLType,

    firstOperand: TermNode,
    secondOperand: TermNode
    thirdOperand: TermNode
}



export type JoinKind = "inner" | "left" | "right" | "full";

export type JoinNode = {
    type: TokenType.keywordJoin,
    position: TextPosition,
    sqlType?: SQLType,

    kind: JoinKind,
    on?: TermNode,
    using?: NameWithPosition[],
    isNatural?: boolean,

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

    elements: TermNode[]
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


