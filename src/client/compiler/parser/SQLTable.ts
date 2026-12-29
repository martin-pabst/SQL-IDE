import { ColumnStructure, TableStructure } from "../../sqljs-worker/DatabaseTools.js";
import { SQLType, SQLBaseType, SQLDerivedType, SQLTextEnumType, SQLNumberEnumType, SQLUnknownType } from "./SQLTypes.js";


export class Column {

    references: Column;
    fromColumnStructure?: ColumnStructure;
    notNull: boolean;

    constructor(public identifier: string, public type: SQLType, public table: Table, public isPrimaryKey: boolean, public isNullable: boolean, public defaultValue: string, public isAutoIncrement){

    }

    static fromColumnStructure(cs: ColumnStructure, table: Table): Column {

        let typeMatch = cs.completeTypeSQL.match(/^\s*(\w*)\s*(?:\((.*)\))?/);
        let baseTypeIdentifier: string = typeMatch[1];
        let commaSeparatedParameters: string = typeMatch[2];

        let parameterValues: number[] = [];
        if(commaSeparatedParameters != null){
            parameterValues = commaSeparatedParameters.split(',').map(v => parseInt(v.trim()));           
        }

        let type: SQLType;
        
        switch(baseTypeIdentifier){
            case "textEnum":
                type = new SQLTextEnumType(cs.enumValues ?? []);
                break;
            case "realEnum":
            case "integerEnum":
                type = new SQLNumberEnumType((cs.enumValues ?? []).map(v => Number.parseFloat(v)));
                break;
            default:
                // computed columns of views have no type
                type = SQLBaseType.getBaseType(baseTypeIdentifier) ?? new SQLUnknownType(cs.completeTypeSQL);
                if(parameterValues.length > 0 && !(type instanceof SQLUnknownType)){
                    type = new SQLDerivedType(<SQLBaseType>type, parameterValues);
                }
        }

        let column = new Column(cs.name, type, table, cs.isPrimaryKey, !cs.isPrimaryKey, cs.defaultValue, cs.isAutoIncrement);
        column.notNull = cs.notNull;
        
        column.fromColumnStructure = cs;

        return column;
    }

}

export class Table {
    
    public columns: Column[] = [];

    public size: number;
    type: ("table"|"view");

    /** names of the primary key's columns */
    primaryKey: string[] = [];

    /** true if the table's structure isn't known, e.g. because it's made by a statement with an error */
    isIncomplete?: boolean;

    constructor(public identifier: string){

    }

    private static fromTableStructure(ts: TableStructure): Table {
        let table: Table = new Table(ts.name);
        table.columns = ts.columns.map( column => Column.fromColumnStructure(column, table));
        table.size = ts.size;
        table.type = ts.type;
        table.primaryKey = ts.primaryKey ?? [];
        return table;
    }

    static fromTableStructureList(tsList: TableStructure[]): Table[]{

        if(tsList == null) tsList = [];

        let tables: Table[] = tsList.map(ts => Table.fromTableStructure(ts));

        let columnStructureToColumnMap: Map<ColumnStructure, Column> = new Map();
        for(let table of tables){
            for(let column of table.columns){
                columnStructureToColumnMap.set(column.fromColumnStructure, column);
            }
        }

        for(let table of tables){
            for(let column of table.columns){
                let referencedCs = column.fromColumnStructure.references;
                if(referencedCs != null){
                    let referencedColumn = columnStructureToColumnMap.get(referencedCs);
                    column.references = referencedColumn;
                }
            }
        }

        return tables;
    }

}
