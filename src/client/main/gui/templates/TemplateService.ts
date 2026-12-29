import { ajaxAsync } from "../../../communication/AjaxHelper.js";
import type { EditableTemplate, GetEditableTemplatesResponse, UpdateTemplatePropertiesRequest, UpdateTemplatePropertiesResponse } from "../../../communication/Data.js";
import { CommunicationMessages } from "../../../communication/CommunicationMessages.js";

/**
 * Each method throws an Error with the server's message if the request fails.
 */
export class TemplateService {

    /**
     * Own templates; for school admins additionally all templates which are published to their whole school
     */
    static async getEditableTemplates(): Promise<EditableTemplate[]> {
        return (await this.post<GetEditableTemplatesResponse>("getEditableTemplates", {})).templates;
    }

    static async updateProperties(request: UpdateTemplatePropertiesRequest): Promise<EditableTemplate> {
        return (await this.post<UpdateTemplatePropertiesResponse>("updateTemplateProperties", request)).template;
    }

    private static async post<T>(servlet: string, request: any): Promise<T> {
        let response = await ajaxAsync("servlet/" + servlet, request);
        if (!response?.success) throw new Error(response?.message ?? CommunicationMessages.errorProcessingRequest());
        return response as T;
    }
}
