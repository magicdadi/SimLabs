import React,{useContext}from'react';
import{ItemModeContext,ArtworkClassContext}from'./ArtworkContext';
import ArtworkImage,{loadArtwork,useArtwork}from'./ArtworkImage';
export function actionIcon(id?:number,name?:string,ptr=false,characterClass=''){return loadArtwork('spellIcon',{id,name,ptr,characterClass});}
export default function SpellIcon({id,name}:any){const ptr=useContext(ItemModeContext),characterClass=useContext(ArtworkClassContext),src=useArtwork('spellIcon',{id,name,ptr,characterClass});return <span className="spell-icon" role="img" title={name} aria-label={`${name||'Ability'} icon`}><ArtworkImage src={src}/></span>;}
