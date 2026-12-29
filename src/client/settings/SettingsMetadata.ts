import { TranslatedText } from "../../tools/language/LanguageManager";
import type { Main } from "../main/Main";
import { applyTableViewSettings } from "../main/gui/TableViewSettings";
import { SettingsMessages } from "./SettingsMessages";
import explorer from '/assets/graphics/settings/explorer.png';
import hoverOverOperator from '/assets/graphics/settings/hover_over_operator.png';
import scopeLines from '/assets/graphics/settings/scope_lines.png';

import type * as monaco from 'monaco-editor';
import { SettingKey, SettingsScope, SettingValue } from "./SettingsStore";


export type SettingValues = Partial<Record<SettingKey, SettingValue>>;

export type SettingsMetadataType = 'setting' | 'group';

export type SettingsAction = (main: Main, value: SettingValue) => void;

export type SettingMetadata = {
    key: SettingKey;
    settingType: 'setting',
    scopes?: SettingsScope[]; // Optional scopes for the setting
    name: TranslatedText;
    description: TranslatedText | undefined;
    type: 'enumeration' | 'string' | 'boolean';
    optionValues?: SettingValue[]; // For string settings with predefined options
    optionTexts?: TranslatedText[]; // For string settings with translated options
    /**
     * Values ordered from the most restrictive to the most generous one. If a student's classes have different
     * values, the most restrictive one wins (see ClassSettingsMerger). Required for settings whose class value is
     * binding (SettingPrecedenceValues 'classSchoolUserDefault').
     */
    restrictiveness?: SettingValue[];
    action?: SettingsAction; // Optional action to perform when the setting is changed
    image?: string;
    imageWidth?: string;
}

export type GroupOfSettingMetadata = {
    settingType: 'group';
    scopes?: SettingsScope[]; // Optional scopes for the group
    name: TranslatedText;
    description: TranslatedText | undefined;
    settings: (SettingMetadata | GroupOfSettingMetadata)[];
    image?: string;
    isSchooladminOnly?: boolean; // Optional flag to indicate if the group is only for schooladmin users

}

export var AllSettingsMetadata: GroupOfSettingMetadata[] = [
    {
        settingType: 'group',
        name: SettingsMessages.EditorSettingsName,
        description: SettingsMessages.EditorSettingsDescription,
        settings: [
            {
                settingType: 'group',
                name: SettingsMessages.HoverVerbosityName,
                description: SettingsMessages.HoverVerbosityDescription,
                settings: [
                    {
                        key: "editor.hoverVerbosity.showHelpOnKeywordsAndOperators",
                        restrictiveness: [false, true],
                        settingType: 'setting',
                        name: SettingsMessages.ShowHelpOnKeywordsAndOperators,
                        description: undefined,
                        type: 'boolean',
                        image: hoverOverOperator,
                    }

                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.ContextSensitiveHelpName,
                description: SettingsMessages.ContextSensitiveHelpDescription,
                settings: [
                    {
                        key: "editor.contextSensitiveHelp.offerStatementTemplates",
                        settingType: 'setting',
                        name: SettingsMessages.OfferStatementTemplates,
                        description: undefined,
                        type: 'boolean'
                    },
                    {
                        key: "editor.contextSensitiveHelp.offerIdentifiers",
                        settingType: 'setting',
                        name: SettingsMessages.OfferIdentifiers,
                        description: undefined,
                        type: 'boolean'
                    },
                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.TypingAssistanceName,
                description: SettingsMessages.TypingAssistanceDescription,
                settings: [
                    {
                        key: "editor.autoClosingBrackets",
                        settingType: 'setting',
                        name: SettingsMessages.AutoClosingBracketsName,
                        description: SettingsMessages.AutoClosingBracketsDescription,
                        type: 'enumeration',
                        optionValues: ["always", "beforeWhitespace", "never"],
                        optionTexts: [SettingsMessages.AutoClosingBracketsAlways,
                        SettingsMessages.AutoClosingBracketsBeforeWhitespace,
                        SettingsMessages.AutoClosingBracketsNever],
                        action: (main, value) => {
                            main.getMonacoEditor().updateOptions({
                                autoClosingBrackets: value as monaco.editor.EditorAutoClosingStrategy
                            })
                        }
                    },
                    {
                        key: "editor.autoClosingQuotes",
                        settingType: 'setting',
                        name: SettingsMessages.AutoClosingQuotesName,
                        description: SettingsMessages.AutoClosingQuotesDescription,
                        type: 'enumeration',
                        optionValues: ["always", "beforeWhitespace", "never"],
                        optionTexts: [SettingsMessages.AutoClosingBracketsAlways,
                        SettingsMessages.AutoClosingBracketsBeforeWhitespace,
                        SettingsMessages.AutoClosingBracketsNever],
                        action: (main, value) => {
                            main.getMonacoEditor().updateOptions({
                                autoClosingQuotes: value as monaco.editor.EditorAutoClosingStrategy
                            })
                        }
                    },
                    {
                        key: "editor.autoSemicolons",
                        settingType: 'setting',
                        name: SettingsMessages.AutoSemicolonsName,
                        description: SettingsMessages.AutoSemicolonsDescription,
                        type: 'boolean',
                        optionTexts: [SettingsMessages.On, SettingsMessages.Off],
                    },

                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.EditorViewSettings,
                description: SettingsMessages.EditorViewSettingsDescription,
                settings: [
                    {
                        key: "editor.bracketPairLines",
                        settingType: 'setting',
                        name: SettingsMessages.BracketPairLines,
                        description: SettingsMessages.BracketPairLinesDescription,
                        type: 'enumeration',
                        optionValues: ["off", "vertical", "verticalAndUnderlined"],
                        optionTexts: [SettingsMessages.BracketPairLinesOff,
                        SettingsMessages.BracketPairLinesVertical,
                        SettingsMessages.BracketPairLinesVerticalAndUnderlined],
                        action: (main, value) => {
                            main.getMonacoEditor().updateOptions({
                                guides: {
                                    bracketPairs: value !== 'off',
                                    highlightActiveBracketPair: value !== 'off',
                                    bracketPairsHorizontal: (value === 'verticalAndUnderlined')
                                } as monaco.editor.IGuidesOptions
                            })
                        },
                        image: scopeLines
                    },
                ]
            },

        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.CompilerSettingsName,
        description: SettingsMessages.CompilerSettingsDescription,
        settings: [
            {
                settingType: 'group',
                name: SettingsMessages.CompilerErrorsName,
                description: SettingsMessages.CompilerErrorsDescription,
                settings: [
                    {
                        key: "compiler.errors.correctGroupByAttributes",
                        settingType: 'setting',
                        name: SettingsMessages.CorrectGroupByAttributesName,
                        description: SettingsMessages.CorrectGroupByAttributesDescription,
                        type: 'enumeration',
                        optionValues: ["none", "warning", "error"],
                        optionTexts: [
                            SettingsMessages.NoError,
                            SettingsMessages.Warning,
                            SettingsMessages.Error
                        ],
                        action: (main, value) => {
                            main.currentWorkspace.moduleStore.dirty = true;
                            main.compileIfDirty();
                        }
                    }

                ]
            },
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.ExplorerSettingsName,
        description: SettingsMessages.ExplorerSettingsDescription,
        image: explorer,
        settings: [
            {
                key: "explorer.fileOrder",
                settingType: 'setting',
                name: SettingsMessages.ExplorerFileOrderName,
                description: SettingsMessages.ExplorerFileOrderDescription,
                type: 'enumeration',
                optionValues: ["comparator", "user-defined"],
                optionTexts: [
                    SettingsMessages.ExplorerOrderComparator,
                    SettingsMessages.ExplorerOrderUserDefined
                ],
                action: (main, value) => {
                    let treeview = main.projectExplorer.fileTreeview;
                    treeview.config.orderBy = value as 'comparator' | 'user-defined';
                    treeview.sort();
                }
            },
            {
                key: "explorer.workspaceOrder",
                settingType: 'setting',
                name: SettingsMessages.ExplorerDatabaseOrderName,
                description: SettingsMessages.ExplorerDatabaseOrderDescription,
                type: 'enumeration',
                optionValues: ["comparator", "user-defined"],
                optionTexts: [
                    SettingsMessages.ExplorerOrderComparator,
                    SettingsMessages.ExplorerOrderUserDefined
                ],
                action: (main, value) => {
                    let treeview = main.projectExplorer.workspaceTreeview;
                    treeview.config.orderBy = value as 'comparator' | 'user-defined';
                    treeview.sort();
                }
            },
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.CsvExportSettingsName,
        description: SettingsMessages.CsvExportSettingsDescription,
        settings: [
            {
                key: "csvExport.withColumnIdentifiers",
                settingType: 'setting',
                name: SettingsMessages.CsvExportWithColumnIdentifiersName,
                description: SettingsMessages.CsvExportWithColumnIdentifiersDescription,
                type: 'boolean',
            },
            {
                key: "csvExport.separator",
                settingType: 'setting',
                name: SettingsMessages.CsvExportSeparatorName,
                description: SettingsMessages.CsvExportSeparatorDescription,
                type: 'enumeration',
                optionValues: ["comma", "semicolon", "tab"],
                optionTexts: [
                    SettingsMessages.CsvExportSeparatorComma,
                    SettingsMessages.CsvExportSeparatorSemicolon,
                    SettingsMessages.CsvExportSeparatorTab
                ],
            },
            {
                key: "csvExport.quotesAroundValues",
                settingType: 'setting',
                name: SettingsMessages.CsvExportQuotesAroundValuesName,
                description: SettingsMessages.CsvExportQuotesAroundValuesDescription,
                type: 'enumeration',
                optionValues: ["singleQuote", "doubleQuote", "none"],
                optionTexts: [
                    SettingsMessages.CsvExportQuotesAroundValuesSingleQuote,
                    SettingsMessages.CsvExportQuotesAroundValuesDoubleQuote,
                    SettingsMessages.CsvExportQuotesAroundValuesNone
                ],
            },
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.DatabaseDiagramSettingsName,
        description: SettingsMessages.DatabaseDiagramSettingsDescription,
        settings: [
            {
                key: "databaseDiagram.background",
                settingType: 'setting',
                name: SettingsMessages.DatabaseDiagramBackgroundName,
                description: SettingsMessages.DatabaseDiagramBackgroundDescription,
                type: 'enumeration',
                optionValues: ["transparent", "white"],
                optionTexts: [
                    SettingsMessages.DatabaseDiagramBackgroundTransparent,
                    SettingsMessages.DatabaseDiagramBackgroundWhite
                ],
            },
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.TableViewSettingsName,
        description: SettingsMessages.TableViewSettingsDescription,
        settings: [
            {
                key: "tableView.nullValues",
                settingType: 'setting',
                name: SettingsMessages.TableViewNullValuesName,
                description: SettingsMessages.TableViewNullValuesDescription,
                type: 'enumeration',
                optionValues: ["null", "empty"],
                optionTexts: [
                    SettingsMessages.TableViewNullValuesNull,
                    SettingsMessages.TableViewNullValuesEmpty
                ],
                action: (main) => applyTableViewSettings(main)
            },
            {
                key: "tableView.editor",
                restrictiveness: [false, true],
                settingType: 'setting',
                name: SettingsMessages.TableViewEditorName,
                description: SettingsMessages.TableViewEditorDescription,
                type: 'boolean',
                optionTexts: [SettingsMessages.yes, SettingsMessages.no],
                action: (main) => applyTableViewSettings(main)
            },
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.SchooladminSettingsName,
        description: SettingsMessages.SchooladminSettingsDescription,
        isSchooladminOnly: true, // This group is only for schooladmin users
        settings: [
            {
                key: "schooladmin.functionality.pruefungen",
                settingType: 'setting',
                name: SettingsMessages.PruefungFunctionalityName,
                description: SettingsMessages.PruefungFunctionalityDescription,
                type: 'enumeration',
                optionValues: ["enabled", "disabled"],
                optionTexts: [
                    SettingsMessages.enabled,
                    SettingsMessages.disabled
                ],
                action: (main, value) => {
                    main.teacherExplorer.initPruefungButtons();
                }
            }
        ]
    }

]

