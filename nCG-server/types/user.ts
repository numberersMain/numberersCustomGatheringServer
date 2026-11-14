import { Entity } from "./entity.ts";

export default class User extends Entity {
    username: string;
    pass: string;
    accentColor: string = "#ff6699";

    constructor(username:string, pass:string) {
        super();
        this.username = username;
        this.pass = pass;
    }
}