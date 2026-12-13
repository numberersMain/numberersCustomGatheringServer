import type { Card, CardIdentity, CardIdentityWithAmount } from "../types/card.ts";
import type { Deck, DeckZone } from "../types/deck.ts";
import { CustomSet, Set } from "../types/set.ts";
import type User from "../types/user.ts";
import FilePersistance from "./filePersistance.ts";

type GameState = {}; // implement in types

export default interface Persistance {
    storeSet(code:string, set:Set):Set;
    loadSet(set:string):Set;
    listSets():Set[];
    existsSet(code:string):boolean;

    storeCard(set:string|Set, cardNumber:string, card:Card):Card;
    loadCard(set:string|Set, cardNumber:string):Card;
    loadImage(set:string, cardNumber:string):Promise<Buffer>;
    storeImage(set:string, cardNumber:string, image:Buffer):Buffer;
    listCardsInSet(set:string|Set):Card[];
    addCardToSet(set:string|CustomSet, cardNumber:string, card:Card):Set;
    deleteSetCard(set:string|Set, card:Card):Set;
    existsCard(set:string|Set, cardNumber:string):boolean;
    searchCard(n:string, o:string, t:string, c:string):CardIdentity[];

    storeDeck(deck:Deck):Deck;
    loadDeck(id:string):Deck;
    listDecks():Deck[];
    listCardsInDeck(deck:string|Deck, zone?:DeckZone):CardIdentityWithAmount[];
    addCardToDeck(deck:string|Deck, card:CardIdentityWithAmount, zone:DeckZone):Deck;
    deleteDeckCard(deck:string|Deck, card:CardIdentityWithAmount, zone:DeckZone):Deck;
    existsDeck(deck:string):boolean;

    storeGameState(gameState:GameState):GameState;
    loadGameState(id:string):GameState;
    listRunningGameStates():GameState[];
    listRunningGameStatesPertainingToUser(user:string|User):GameState[];

    storeUser(username:string, user:User):User;
    loadUser(username:string):User;
    storeUserSet(set:string|Set, user:string|User):{user:User, set:Set};
    storeUserDeck(deck:string|Deck, user:string|User):{user:User, deck:Deck};
    listUserSets(user:string|User):Set[];
    listUserDecks(user:string|User):Deck[];
    listCardsInUserSets(user:string|User):Card[];
    deleteUserSet(user:string|User, set:string|Set):User;
    deleteUserDeck(user:string|User, deck:string|Deck):User;
}

export const instance:Persistance = new FilePersistance();