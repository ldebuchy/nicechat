const User = require('../../models/user_model');
const Workspace = require('../../models/workspace_model');
const Message = require('../../models/message_model');

// Vérifie que le workspace et le channel existent et que l'utilisateur est membre du workspace.
// Renvoie une erreur {status, message} si l'accès est refusé, null sinon.
const checkChannelAccess = async (workspaceId, channelId, userId) => {
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
        return {status: 404, message: 'Workspace not found'};
    }

    if (!workspace.members.includes(userId)) {
        return {status: 403, message: 'You are not a member of this workspace'};
    }

    if (!workspace.channels.id(channelId)) {
        return {status: 404, message: 'Channel not found'};
    }

    return null;
}

const createMessage = async (req, res) => {
    const {workspaceId, channelId} = req.params;
    const content = req.body.message;
    const userId = req.user._id;
    const parentId = req.body.parent_id;

    try {
        const accessError = await checkChannelAccess(workspaceId, channelId, userId);
        if (accessError) {
            return res.status(accessError.status).send({message: accessError.message});
        }

        const message = new Message({
            content: content,
            user_id: userId,
            parent_id: parentId,
            channel_id: channelId,
            workspace_id: workspaceId,
        });

        await message.save();

        return res.status(201).send({message: 'Message created', data: message});
    } catch (error) {
        return res.status(500).send({message: error.message});
    }
}

getMessages = async (req, res) => {
    const {workspaceId, channelId} = req.params;
    let {start, end} = req.query;

    try {
        const accessError = await checkChannelAccess(workspaceId, channelId, req.user._id);
        if (accessError) {
            return res.status(accessError.status).send({message: accessError.message});
        }

        if (!start) {
            start = 0;
        }
        if (!end) {
            end = await Message.countDocuments({channel_id: channelId, workspace_id: workspaceId});
        }

        let messages = [];
        
        // On récupère les messages triés par date situés entre les deux index
        messages = await Message.find({channel_id: channelId, workspace_id: workspaceId})
            .sort({created_at: 1})
            .skip(start)
            .limit(end - start);
        
        return res.status(200).send({data: messages});
    } catch (error) {
        return res.status(500).send({message: error.message});
    }
}

const getLastMessageDate = async (req, res) => {
    const {workspaceId, channelId} = req.params;
    
    try {
        const accessError = await checkChannelAccess(workspaceId, channelId, req.user._id);
        if (accessError) {
            return res.status(accessError.status).send({message: accessError.message});
        }

        const message = await Message.find({channel_id: channelId, workspace_id: workspaceId})
            .sort({created_at: -1})
            .limit(1);
        
        if (message.length === 0) {
            return res.status(200).send({message: 'No message found'});
        }

        return res.status(200).send({data: message[0].created_at});
    } catch (error) {
        return res.status(500).send({message: error.message});
    }
}
        
module.exports = {createMessage, getMessages, getLastMessageDate};
