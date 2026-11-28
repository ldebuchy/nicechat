const User = require('../../models/user_model');
const Workspace = require('../../models/workspace_model');
const Message = require('../../models/message_model');
require('dotenv').config();

const ADMIN_ID = process.env.ADMIN_ID; // récupération de l'ID de l'administrateur

const getUser = (req, res) => {
    // si un paramètre est passé dans la requête, on récupère l'utilisateur correspondant sinon on récupère l'utilisateur connecté
    const _id = req.params.id || req.user._id;
    
    // on tient compte du cas où l'utilisateur n'existe pas
    User.findById(_id).then((user) => {
        if (!user) {
            return res.status(404).send();
        }

        user.password = undefined; // on enlève le mot de passe
        
        res.send(user);
    }).catch((error) => {
        res.status(500).send(error);
    });
}

const getAllUsers = (req, res) => {
    User.find().then((users) => {
        // on supprime les informations sensibles et inutiles
        users.forEach(user => {
            user.email = undefined;
            user.password = undefined;
            user.workspaces = undefined;
            user.created_at = undefined;
            user.__v = undefined;
        });
        
        res.status(200).send(users);
    }).catch((error) => {
        res.status(500).send(error);
    });
}

const update = async (req, res) => {
    const _id = req.params.id || req.user._id;

    // Seul l'utilisateur lui-même ou l'administrateur peut modifier un compte
    if (req.user._id !== _id && req.user._id !== ADMIN_ID) {
        return res.status(403).send({message: 'Unauthorized'});
    }

    // Liste blanche : le mot de passe, les workspaces, etc. ne sont pas modifiables ici
    const changes = {};
    if (req.body.username !== undefined) changes.username = req.body.username;
    if (req.body.email !== undefined) changes.email = req.body.email;

    try {
        // On empêche de prendre le nom d'utilisateur ou l'email d'un autre compte.
        // Le $or n'est construit qu'avec les champs envoyés : {username: undefined}
        // serait réduit à {} par Mongoose et correspondrait à tous les documents.
        const unique = Object.entries(changes).map(([field, value]) => ({[field]: value}));
        if (unique.length > 0) {
            const conflict = await User.findOne({_id: {$ne: _id}, $or: unique});
            if (conflict) {
                return res.status(409).send({message: 'Username or email already used'});
            }
        }

        const user = await User.findByIdAndUpdate(_id, changes, {new: true, runValidators: true});
        if (!user) {
            return res.status(404).send();
        }
        res.send(user);
    } catch (error) {
        res.status(500).send(error);
    }
}

const deleteUser = async (req, res) => {
    const _id = req.params.id;
    if (req.user._id !== _id && req.user._id !== ADMIN_ID) {
        return res.status(403).send({message: 'Unauthorized'});
    }

    try {
        const user = await User.findById(_id);
        if (!user) {
            return res.status(404).send();
        }

        // On retire l'utilisateur de la liste des membres de tous ses workspaces
        await Workspace.updateMany({members: user._id}, {$pull: {members: user._id}});

        // Workspaces dont l'utilisateur est propriétaire (members ne le contient déjà plus)
        const ownedWorkspaces = await Workspace.find({owner_id: user._id});
        for (const workspace of ownedWorkspaces) {
            if (workspace.members.length > 0) {
                // On transfère la propriété au membre le plus ancien (premier arrivé dans la liste)
                workspace.owner_id = workspace.members[0];
                await workspace.save();
            } else {
                // Plus aucun membre : on supprime le workspace et tout son contenu
                await Message.deleteMany({workspace_id: workspace._id});
                await User.updateMany({workspaces: workspace._id}, {$pull: {workspaces: workspace._id}});
                await Workspace.findByIdAndDelete(workspace._id);
            }
        }

        await User.findByIdAndDelete(_id);
        res.send(user);
    } catch (error) {
        res.status(500).send(error);
    }
}

module.exports = {getUser, getAllUsers, update, deleteUser};
