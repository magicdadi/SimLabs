export function explainSimulationError(message){
 const raw=String(message||''),profile=raw.match(/Profileset ['"](.+?)['"]: Player/ )?.[1],player=raw.match(/Player ['"](.+?)['"]:/)?.[1],line=Number(raw.match(/line\s+(\d+)/i)?.[1])||null;
 let category='engine',subject=null,title='Simulation could not finish',fix='Review the saved input and engine log, correct the reported setting, then run again.';
 const consumable=raw.match(/Invalid consumable ['"]([^'"]+)/i),rune=raw.match(/Unable to find expansion talent ['"]([^'"]+)/i),item=raw.match(/(?:Unable to (?:decode|find|initialize) item|Invalid item)[^\r\n]*/i),action=raw.match(/Action ['"]([^'"]+)/i);
 if(consumable){category='consumable';subject=consumable[1];title='A consumable is unavailable';fix='Check the food, flask, potion or weapon enhancement in this setup. Choose a supported option and verify that the engine and game-data mode match your profile.';}
 else if(rune){category='rune';subject=rune[1];title='An Omnium Folio rune could not be loaded';fix='Check live versus PTR mode and the Folio selection. Use a matching engine or correct the rune directive in a copy of the saved input.';}
 else if(item||/Unable to decode.*(?:gem|enchant)|Invalid.*(?:gem|enchant)/i.test(raw)){category='item';subject=item?.[0]||null;title='An item or enhancement could not be loaded';fix='Check the item ID, item level, bonus IDs, gems and enchant for the affected setup. Confirm that the installed engine supports that item.';}
 else if(action||/parse|syntax|Unexpected parameter|Unknown option|Invalid option/i.test(raw)){category='directive';subject=action?.[1]||null;title='A simulation instruction is invalid';fix='Open the saved input and review the reported action or option. Correct it in a copy, preserving the original profile and log.';}
 else if(/closed before this run|interrupted/i.test(raw)){category='interrupted';title='The previous run was interrupted';fix='Review the saved input and log. Run again starts a fresh simulation; partial results are not a completed ranking.';}
 else if(/timeout|timed out/i.test(raw)){category='timeout';title='The simulation reached its time limit';fix='Increase the timeout in Settings or reduce the work selected, then rerun. The failed run remains saved.';}
 else if(/ENOENT|executable.*missing|engine.*missing/i.test(raw)){category='engine-missing';title='The SimulationCraft engine is unavailable';fix='Check the installed engine in Update Center or repair the application installation, then run again.';}
 return{category,subject,title,fix,profile,player,line,raw};
}
