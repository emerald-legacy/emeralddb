import {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js'

export interface Config {
  botToken: string
  clientId: string
}

export interface Command {
  name: string
  command: { toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody }
  handler(interaction: ChatInputCommandInteraction): Promise<unknown>
}

export interface CardInput {
  id: string
  name: string
  name_extra: string | null
}

export interface CardPackInput {
  card_id: string
  image_url: string | null
}

export interface RulingInput {
  id: number
  text: string
  source?: string | null
  link?: string | null
}

export interface CachedCard {
  image: string
  id: string
  name: string
}
