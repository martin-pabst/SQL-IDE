import { ClassData, UserData } from "../../communication/Data.js";
import { Workspace } from "../../workspace/Workspace.js";
import { Main } from "../Main.js";
import jQuery from "jquery";
import { HomeworkMessages } from "./language/HomeworkMessages.js";

export class DistributeToStudentsDialog {

    $dialog: JQuery<HTMLElement>;
    $dialogMain: JQuery<HTMLElement>;
    studentCount: number = 0;

    constructor(private classes: ClassData[], private workspace: Workspace, private main: Main){
        this.init();
    }

    private init() {
        this.$dialog = jQuery('#dialog');
        jQuery('#main').css('visibility', 'hidden');
        this.$dialog.append(jQuery(
            `<div class="jo_ds_heading">${HomeworkMessages.distributeHeading()}</div>
             <div class="jo_ds_settings">
                <div class="jo_ds_settings_caption">${HomeworkMessages.workspace()}:</div><div class="jo_ds_workspacename">${this.workspace.name}</div>
                <div class="jo_ds_settings_caption">${HomeworkMessages.filterList()}</div><div class="jo_ds_filterdiv"><input class="dialog-input"></input></div>
             </div>
             <div class="jo_ds_student_list jo_scrollable">
             </div>
             <div class="jo_ds_selected_message"></div>
             <div class="dialog-buttonRow jo_ds_buttonRow">
                <button id="jo_ds_cancel_button">${HomeworkMessages.cancel()}</button>
                <button id="jo_ds_distribute_button">${HomeworkMessages.distribute()}</button>
             </div>
            `
        ));

        let $studentList = jQuery('.jo_ds_student_list');
        let that = this;

        // a student may be member of several classes of the teacher: she/he is listed only once,
        // with the names of all these classes
        let studentMap: Map<number, { student: UserData, classNames: string[] }> = new Map();

        for(let klass of this.classes){
            for(let student of klass.students){
                if(!studentMap.has(student.id)) studentMap.set(student.id, { student: student, classNames: [] });
                studentMap.get(student.id).classNames.push(klass.name);
            }
        }

        let entries = Array.from(studentMap.values()).map(({student, classNames}) =>
            ({ student: student, classLabel: classNames.sort((a, b) => a.localeCompare(b)).join(", ") }));

        entries.sort((a, b) => a.classLabel.localeCompare(b.classLabel)
            || a.student.familienname.localeCompare(b.student.familienname)
            || a.student.rufname.localeCompare(b.student.rufname));

        for(let {student, classLabel} of entries){
            let $studentLine = jQuery('<div class="jo_ds_student_line">');
            let $studentClass = jQuery('<div class="jo_ds_student_class"></div>').text(classLabel);
            let $studentName = jQuery('<div class="jo_ds_student_name"></div>').text(`${student.rufname} ${student.familienname}`);
            $studentLine.append($studentClass, $studentName);
            $studentList.append($studentLine);
            $studentLine.on('mousedown', () => {
                $studentLine.toggleClass('jo_active');
                 that.studentCount += $studentLine.hasClass('jo_active') ? 1 : -1;
                 jQuery('.jo_ds_selected_message').text(HomeworkMessages.studentsSelected(that.studentCount));
            });
            $studentLine.data('student', student);
            $studentLine.data('classLabel', classLabel);
        }

        jQuery('.jo_ds_filterdiv>input').on('input', () => {
            let filterText = <string>jQuery('.jo_ds_filterdiv>input').val();
            if(filterText == null || filterText == ""){
                jQuery('.jo_ds_student_line').show();
            } else {
                jQuery('.jo_ds_student_line').each((index, element) => {
                let filterTextLowerCase = filterText.toLocaleLowerCase();
                    let $element = jQuery(element);
                    let classLabel: string = $element.data('classLabel');
                    let student: UserData = $element.data('student');
                    let text = classLabel + " " + student.rufname + " " + student.familienname;
                    if(text.toLocaleLowerCase().indexOf(filterTextLowerCase) >= 0){
                        $element.show();
                    } else {
                        $element.hide();
                    }
                });

            }
            
        });


        this.$dialogMain = this.$dialog.find('.dialog-main');
        this.$dialog.css('visibility', 'visible');

        jQuery('#jo_ds_cancel_button').on('click', () => { that.close() });
        jQuery('#jo_ds_distribute_button').on('click', () => {that.distributeDatabase();});

        (<HTMLInputElement>jQuery('.jo_ds_filterdiv>input')[0]).focus();

    }

    distributeDatabase() {

        let student_ids: number[] = [];
        jQuery('.jo_ds_student_line').each((index, element) => {
            let $element = jQuery(element);
            if($element.hasClass('jo_active')){
                let student: UserData = $element.data('student');
                student_ids.push(student.id);
            }
        });

        this.close();

        this.main.networkManager.sendDistributeWorkspace(this.workspace, null, student_ids, (error: string) => {
            if (error == null) {
                let networkManager = this.main.networkManager;
                let dt = networkManager.updateFrequencyInSeconds * networkManager.forcedUpdateEvery;
                alert(HomeworkMessages.workspaceDistributed(this.workspace.name, student_ids.length, dt));
            } else {
                alert(error);
            }
        });

    }


    close() {
        this.$dialog.css('visibility', 'hidden');
        this.$dialog.empty();
        jQuery('#main').css('visibility', 'visible');
    }

    

}