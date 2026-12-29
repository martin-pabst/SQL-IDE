import { csrfToken } from "../client/communication/AjaxHelper.js";
import { UploadTemplateResponse } from "../client/communication/Data.js";
import { Main } from "../client/main/Main.js";
import { TemplateMessages } from "../client/main/gui/language/TemplateMessages.js";
import { DatabaseTool } from "../client/sqljs-worker/DatabaseTools.js";
import { Workspace } from "../client/workspace/Workspace.js";
import pako from 'pako';
import jQuery from "jquery";
import { DatabaseMessages } from "../client/main/gui/language/DatabaseMessages.js";

export class TemplateUploader {

    uploadCurrentDatabase(workspace_id: number, main: Main, compressedDump: Uint8Array | null, 
        reason: "publishDatabaseAsTemplate" | "uploadBaseTemplateForWorkspace" | "distributeWorkspace", 
        callback: (response: UploadTemplateResponse) => void = () => { }) {
            
        main.waitOverlay.show(TemplateMessages.uploading());
        if (workspace_id >= 0) {
            let dbTool = main.getDatabaseTool();
            dbTool.export((buffer) => {
                buffer = pako.deflate(buffer);
                this.uploadIntern(buffer, workspace_id, reason, main, callback);
            }, (error) => {
                alert(DatabaseMessages.errorUploading(error))
                main.waitOverlay.hide();
            })
        } else {
            this.uploadIntern(compressedDump, -1, reason, main, callback);
        }

    }


    /**
     * Uploads the current state of the workspace's database as content of the template which belongs to the database.
     * The database is fetched from the server and set up in its own worker, so neither the currently open workspace nor
     * its database is affected.
     */
    async publishDatabaseOfWorkspace(workspaceId: number, main: Main): Promise<void> {
        main.waitOverlay.show(TemplateMessages.uploading());
        let databaseTool = new DatabaseTool(main);
        try {
            let workspace = new Workspace("", main, main.user.id);
            workspace.id = workspaceId;
            await new Promise<void>((resolve, reject) => main.networkManager.fetchDatabase(workspace,
                error => error == null ? resolve() : reject(new Error(error))));

            await new Promise<void>(resolve => databaseTool.initializeWorker(workspace.database.templateDump,
                workspace.database.statements, undefined, resolve));

            let buffer = await new Promise<Uint8Array>((resolve, reject) =>
                databaseTool.export(resolve, error => reject(new Error(error))));

            // initializeWorker hides the overlay
            main.waitOverlay.show(TemplateMessages.uploading());
            await new Promise<void>((resolve, reject) => this.uploadIntern(pako.deflate(buffer), workspaceId,
                "publishDatabaseAsTemplate", main, () => resolve(), message => reject(new Error(message))));
        } finally {
            databaseTool.worker?.terminate();
            main.waitOverlay.hide();
        }
    }

    private uploadIntern(buffer: Uint8Array, workspace_id: number,
        reason: "publishDatabaseAsTemplate" | "uploadBaseTemplateForWorkspace"| "distributeWorkspace",
        main: Main, callback: (response: UploadTemplateResponse) => void,
        errorCallback: (message: string) => void = message => alert(DatabaseMessages.errorUploading(message))) {

        let headers: {[key: string]: string;} = { 'x-workspaceid': "" + workspace_id, "x-reason": reason };
        if(csrfToken != null) headers["x-token-pm"] = csrfToken;
        
        jQuery.ajax({
            type: 'POST',
            async: true,
            contentType: 'application/octet-stream',
            data: buffer,
            processData: false,
            headers: headers,
            url: "servlet/uploadTemplate",
            success: function (response: UploadTemplateResponse) {
                main.waitOverlay.hide();
                if (response?.success) {
                    callback(response);
                } else {
                    errorCallback(response?.message ?? "");
                }
            },
            error: function (jqXHR, message) {
                main.waitOverlay.hide();
                errorCallback(message);
            }
        }
        );
        return buffer;
    }
}