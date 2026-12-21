// Use the same signed-in party sockets and round key as the lobby.
module.exports=async function readyPlayers(game,clients,until){
  const ready=()=>clients[0].party.state?.active[game]?.ready
  await until(()=>ready()?.players.length===clients.length)
  const {key}=ready()
  for(const {party} of clients)party.send({type:'ready',game,key,ready:true})
  await until(()=>ready()?.all)
}
