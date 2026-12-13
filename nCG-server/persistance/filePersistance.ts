import { Hash } from "crypto";
import { CustomSet, Set } from "../types/set.ts";
import type Persistance from "./persistance.ts";
import * as fs from 'fs';
import { Card, deepReducedCopyCard, type CardIdentity, type CardIdentityWithAmount } from "../types/card.ts";
import { Deck, type DeckZone } from "../types/deck.ts";
import axios, { type AxiosResponse } from "axios";
import { loadImage } from "../web/index.ts";
import type User from "../types/user.ts";

type GameState = {}; // implement in types

const path:string = "./content/";
const setsPath:string = path + "sets/";
const cardsPath:string = path + "cards/";
const cardImagesPath:string = path + "images/cards/";
const decksPath:string = path + "decks/";
const gameStatesPath:string = path + "gs/";
const usersPath:string = path + "users/";
const setsSuffix:string = ".json";
const cardsSuffix:string = ".json";
const cardImagesSuffix:string = ".png";
const decksSuffix:string = ".json";
const gameStatesSuffix:string = ".json";
const usersSuffix:string = ".json";
const setsFilePath = (set:string) => setsPath + set + setsSuffix;
const cardsFilePath = (set:string, card:string) => cardsPath + set + ":" + card + cardsSuffix;
const cardImagesFilePath = (set:string, card:string) => cardImagesPath + set + ":" + card + cardImagesSuffix;
const decksFilePath = (deck:string) => decksPath + deck + decksSuffix;
const gameStatesFilePath = (gs:string) => gameStatesPath + gs + gameStatesSuffix;
const usersFilePath = (user:string) => usersPath + user + usersSuffix;

var loadedDir:boolean = false;
if (!fs.existsSync(path)) {
    fs.mkdirSync(path);
}
export default class FilePersistance implements Persistance {
    searchCard(n: string, o: string, t: string, c: string): CardIdentity[] {
        var cardsFound:Card[] = [];

        if (n && n.trim().length > 0) {
            // name provided
            if (cardsFound.length == 0) {
                // must start a fresh search
                const files:string[] = fs.readdirSync(cardsPath);
                for (const cardFileName of files) {
                    const cardFilePath:string = cardsPath + cardFileName;
                    const content:string = fs.readFileSync(cardFilePath).toString();
                    const cardObject:Card = JSON.parse(content);
                    if (cardObject.name.toLowerCase().includes(n.toLowerCase()))
                        cardsFound.push(cardObject);
                }
            } else {
                // reduce cards from search
                cardsFound = cardsFound.filter((value) => value.name.toLowerCase().includes(n.toLowerCase()));
            }
        }

        if (o && o.trim().length > 0) {
            // oracle text provided
            if (cardsFound.length == 0) {
                // must start a fresh search
                const files:string[] = fs.readdirSync(cardsPath);
                for (const cardFileName of files) {
                    const cardFilePath:string = cardsPath + cardFileName;
                    const content:string = fs.readFileSync(cardFilePath).toString();
                    const cardObject:Card = JSON.parse(content);
                    if (cardObject.oracleText && cardObject.oracleText.toLowerCase().includes(o.toLowerCase()))
                        cardsFound.push(cardObject);
                }
            } else {
                // reduce cards from search
                cardsFound = cardsFound.filter((value) => value.oracleText && value.oracleText.toLowerCase().includes(o.toLowerCase()));
            }
        }

        if (t && t.trim().length > 0) {
            // type text provided
            if (cardsFound.length == 0) {
                // must start a fresh search
                const files:string[] = fs.readdirSync(cardsPath);
                for (const cardFileName of files) {
                    const cardFilePath:string = cardsPath + cardFileName;
                    const content:string = fs.readFileSync(cardFilePath).toString();
                    const cardObject:Card = JSON.parse(content);
                    if (cardObject.oracleText && cardObject.typeLine.toLowerCase().includes(t.toLowerCase()))
                        cardsFound.push(cardObject);
                }
            } else {
                // reduce cards from search
                cardsFound = cardsFound.filter((value) => value.typeLine && value.typeLine.toLowerCase().includes(t.toLowerCase()));
            }
        }

        // TODO: ALSO FILTER TO COLORS

        return cardsFound.map((value) => deepReducedCopyCard(value));

    }
    storeImage(set: string, cardNumber: string, image: Buffer): Buffer {
        if (!fs.existsSync(cardImagesPath)) {
            fs.mkdirSync(cardImagesPath, {recursive: true});
        }
        const imagePath = cardImagesFilePath(set.toLowerCase(), cardNumber);
        fs.writeFileSync(imagePath, image);
        return image;
    }
    async loadImage(set: string, cardNumber: string): Promise<Buffer> {
        if (!fs.existsSync(cardImagesPath)) {
            fs.mkdirSync(cardImagesPath, {recursive: true});
        }
        const imagePath = cardImagesFilePath(set.toLowerCase(), cardNumber);
        if (fs.existsSync(imagePath))
            return(fs.readFileSync(imagePath))
        else {
            const image = await loadImage(set, cardNumber);
            fs.writeFileSync(imagePath, image);
            return image;
        }
    }

    existsSet(code: string): boolean {
        return(fs.existsSync(setsFilePath(code.toLowerCase())));
    }
    existsCard(set: string | Set, cardNumber: string): boolean {
        var setCode:string;
        if (set instanceof Set) {
            setCode = set.code;
        } else {
            setCode = set;
        }
        return(fs.existsSync(cardsFilePath(setCode.toLowerCase(), cardNumber)));
    }
    existsDeck(deck: string): boolean {
        return(fs.existsSync(decksFilePath(deck)));
    }

    storeSet(code: string, set: Set): Set {
        set.id = code;
        const content:string = JSON.stringify(set, null, 4);
        if (!fs.existsSync(setsPath)) {
            fs.mkdirSync(setsPath);
        }
        fs.writeFileSync(setsFilePath(code.toLowerCase()), content);
        return set;
    }
    loadSet(set: string): Set {
        const setFilePath:string = setsFilePath(set.toLowerCase());
        const content:string = fs.readFileSync(setFilePath).toString();
        const setObject:Set = JSON.parse(content);
        return setObject;
    }
    listSets(): Set[] {
        const files:string[] = fs.readdirSync(setsPath);
        const sets:Set[] = [];
        for (const setFileName of files) {
            const setFilePath:string = setsPath + setFileName;
            const content:string = fs.readFileSync(setFilePath).toString();
            const setObject:Set = JSON.parse(content);
            sets.push(setObject);
        }
        return sets;
    }
    storeCard(set: string | Set, cardNumber: string, card: Card): Card {
        card.id = card.set.toLowerCase() + "/" + cardNumber;
        const content:string = JSON.stringify(card, null, 4);
        if (!fs.existsSync(cardsPath)) {
            fs.mkdirSync(cardsPath);
        }
        fs.writeFileSync(cardsFilePath(card.set.toLowerCase(), cardNumber), content);
        return card;
    }
    loadCard(set: string | Set, cardNumber: string): Card {
        var setCode:string;
        if (set instanceof Set) {
            setCode = set.code;
        } else {
            setCode = set;
        }
        const cardFilePath:string = cardsFilePath(setCode.toLowerCase(), cardNumber);
        const content:string = fs.readFileSync(cardFilePath).toString();
        const cardObject:Card = JSON.parse(content);
        return cardObject;
    }
    listCardsInSet(set: string | Set, zone?:DeckZone): Card[] {
        var setCode:string;
        if (set instanceof Set) {
            setCode = set.code;
        } else {
            setCode = set;
        }
        const files:string[] = fs.readdirSync(cardsPath);
        const cards:Card[] = [];
        for (const cardFileName of files) {
            const cardFilePath:string = cardsPath + cardFileName;
            const content:string = fs.readFileSync(cardFilePath).toString();
            const cardObject:Card = JSON.parse(content);
            if (cardObject.set.toLowerCase() == setCode.toLowerCase())
                cards.push(cardObject);
        }
        return cards;
    }
    addCardToSet(set: string | CustomSet, cardNumber: string, card: Card): Set {
        var setCode:string;
        if (set instanceof Set) {
            setCode = set.code;
        } else {
            setCode = set;
        }
        const newCard:Card = structuredClone(card);
        newCard.set = setCode.toLowerCase();
        newCard.cardNumber = cardNumber;
        newCard.id = setCode.toLowerCase() + "/" + cardNumber;
        this.storeCard(setCode.toLowerCase(), cardNumber, newCard);
        return this.loadSet(setCode.toLowerCase());
    }
    deleteSetCard(set: string | Set, card: Card): Set {
        throw new Error("Method not implemented.");
    }
    storeDeck(deck: Deck): Deck {
        deck.id = deck.name;
        const content:string = JSON.stringify(deck, null, 4);
        if (!fs.existsSync(decksPath)) {
            fs.mkdirSync(decksPath);
        }
        fs.writeFileSync(decksFilePath(deck.name), content);
        return deck;
    }
    loadDeck(id: string): Deck {
        const deckFilePath:string = decksFilePath(id);
        const content:string = fs.readFileSync(deckFilePath).toString();
        const deckObject:Deck = JSON.parse(content);
        return deckObject;
    }
    listDecks(): Deck[] {
        const files:string[] = fs.readdirSync(decksPath);
        const decks:Deck[] = [];
        for (const deckFileName of files) {
            const deckFilePath:string = decksPath + deckFileName;
            const content:string = fs.readFileSync(deckFilePath).toString();
            const deckObject:Deck = JSON.parse(content);
            decks.push(deckObject);
        }
        return decks;
    }
    listCardsInDeck(deck: string | Deck, zone?:DeckZone): CardIdentityWithAmount[] {
        if (deck instanceof Deck) {
            deck = deck;
        } else {
            deck = this.loadDeck(deck);
        }
        const files:string[] = fs.readdirSync(decksPath);
        const cards:CardIdentityWithAmount[] = [];
        var cardIdentities:CardIdentityWithAmount[];
        if (zone) {
            switch (zone) {
                case ("cmdr"): {
                    cardIdentities = deck.commanders;
                    break;
                }
                case ("cmp"): {
                    cardIdentities = deck.companions;
                    break;
                }
                case ("main"): {
                    cardIdentities = deck.mainboard;
                    break;
                }
                case ("side"): {
                    cardIdentities = deck.sideboard;
                    break;
                }
            }
        } else {
            cardIdentities = new Array().concat(deck.commanders, deck.companions, deck.mainboard, deck.sideboard);
        }
        for (const cardIdentity of cardIdentities) {
            const card:CardIdentityWithAmount = {
                card: this.loadCard(cardIdentity.card.set, cardIdentity.card.cardNumber),
                amount: cardIdentity.amount
            };
            cards.push(card);
        }
        return cards;
    }
    addCardToDeck(deck: string | Deck, card: CardIdentityWithAmount, zone:DeckZone): Deck {
        if (!(deck instanceof Object))
            deck = this.loadDeck(deck);
        if (card.card instanceof Card) {
            card.card = deepReducedCopyCard(card.card);
        }
        var list:CardIdentityWithAmount[] | null | undefined;
        switch (zone) {
            case "cmdr": {
                list = deck.commanders;
                break;
            }
            case "cmp": {
                list = deck.companions;
                break;
            }
            case "main": {
                list = deck.mainboard;
                break;
            }
            case "side": {
                list = deck.sideboard;
                break;
            }
        }
        if (list) {
            var wasAdded = false;
            for (const item of list) {
                if (item.card.cardNumber == card.card.cardNumber && item.card.set == card.card.set) {
                    item.amount += card.amount;
                    wasAdded = true;
                } else {
                }
            }
            if (!wasAdded)
                list.push(card);
        }
        return this.storeDeck(deck);
    }
    deleteDeckCard(deck: string | Deck, card: CardIdentityWithAmount, zone:DeckZone): Deck {
        if (!(deck instanceof Object))
            deck = this.loadDeck(deck);
        if (card.card instanceof Card) {
            card.card = deepReducedCopyCard(card.card);
        }
        var list:CardIdentityWithAmount[] | null | undefined;
        switch (zone) {
            case "cmdr": {
                list = deck.commanders;
                break;
            }
            case "cmp": {
                list = deck.companions;
                break;
            }
            case "main": {
                list = deck.mainboard;
                break;
            }
            case "side": {
                list = deck.sideboard;
                break;
            }
        }
        if (list) {
            for (var i = 0; i < list.length; i++) {
                const item = list[i];
                if (item?.card.cardNumber == card.card.cardNumber && item.card.set == card.card.set) {
                    item.amount -= card.amount;
                    if (item.amount <= 0) {
                        list.splice(i, 1);
                    }
                } else {
                }
            }
        }
        return this.storeDeck(deck);
    }
    storeGameState(gameState: {}): {} {
        throw new Error("Method not implemented.");
    }
    loadGameState(id: string): {} {
        throw new Error("Method not implemented.");
    }
    listRunningGameStates(): {}[] {
        throw new Error("Method not implemented.");
    }
    listRunningGameStatesPertainingToUser(user: string | {}): {}[] {
        throw new Error("Method not implemented.");
    }
    storeUser(username: string, user: User): User {
        user.id = username;
        const content:string = JSON.stringify(user, null, 4);
        if (!fs.existsSync(usersPath)) {
            fs.mkdirSync(usersPath);
        }
        fs.writeFileSync(usersFilePath(username.toLowerCase()), content);
        return user;
    }
    loadUser(username: string): User {
        const userFilePath:string = usersFilePath(username.toLowerCase());
        const content:string = fs.readFileSync(userFilePath).toString();
        const userObject:User = JSON.parse(content);
        return userObject;
    }
    storeUserSet(set: string | Set, user: string | User): { user: User; set: Set; } {
        throw new Error("Method not implemented.");
    }
    storeUserDeck(deck: string | Deck, user: string | User): { user: User; deck: Deck; } {
        throw new Error("Method not implemented.");
    }
    listUserSets(user: string | User): Set[] {
        throw new Error("Method not implemented.");
    }
    listUserDecks(user: string | User): Deck[] {
        throw new Error("Method not implemented.");
    }
    listCardsInUserSets(user: string | User): Card[] {
        throw new Error("Method not implemented.");
    }
    deleteUserSet(user: string | User, set: string | Set): User {
        throw new Error("Method not implemented.");
    }
    deleteUserDeck(user: string | User, deck: string | Deck): User {
        throw new Error("Method not implemented.");
    }
    
}