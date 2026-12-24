// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { LocaleProvider } from "@opg/i18n";
import { newyearCourtUi } from "./index";
import { newyearCourtPreviews } from "./preview";
import type { CourtAction } from "../state";
function phone(label:string){const result=newyearCourtPreviews.find(p=>p.label===label);if(!result||result.surface!=="phone")throw new Error("Missing phone fixture");return result;}
function show(label:string){const preview=phone(label);const send=vi.fn<(action:CourtAction)=>void>();render(<LocaleProvider defaultLocale="ru"><newyearCourtUi.Phone view={preview.view} room={preview.room} deadline={preview.room.game?.deadline??null} timerStartedAt={preview.room.game?.timerStartedAt??null} clock={{now:()=>1735689600000}} send={send} stage={null}/></LocaleProvider>);return send;}
afterEach(cleanup);
describe("court phone controls",()=>{
 it("sends the written assertion",()=>{const send=show("Phone: Enter claim");fireEvent.change(screen.getByLabelText("Утверждение"),{target:{value:"Мандарины достойны отпуска"}});fireEvent.click(screen.getByRole("button",{name:"Отправить"}));expect(send).toHaveBeenCalledWith({type:"claim",round:1,text:"Мандарины достойны отпуска"});});
 it("sends changes of opinion with exact phase and round",()=>{const send=show("Phone: Live jury slider");fireEvent.click(screen.getByRole("button",{name:"Против 200"}));fireEvent.click(screen.getByRole("button",{name:"За 100"}));expect(send.mock.calls).toEqual([[{type:"lean",phase:"debate1",round:1,value:2}],[{type:"lean",phase:"debate1",round:1,value:-1}]]);});
 it("lets the judge select one word and submit its previewed replacement",()=>{const send=show("Phone: Pick replacement");fireEvent.click(screen.getByRole("button",{name:"Оливье"}));fireEvent.change(screen.getByLabelText("Новое слово"),{target:{value:"Пельмень"}});expect(screen.getByText("Пельмень обязано получить собственный паспорт")).toBeTruthy();fireEvent.click(screen.getByRole("button",{name:"Подменить"}));expect(send).toHaveBeenCalledWith({type:"twist",round:1,index:0,word:"Пельмень"});});
});
